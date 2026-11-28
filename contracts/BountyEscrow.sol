// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IQorePQC
 * @notice QoreChain static EVM precompiles for NIST FIPS-204 (ML-DSA-87) verification
 *         and v3.2.4+ 4-tuple on-chain PQC key status checks.
 *         Addresses are intentionally lowercase per QoreChain EVM precompile guidelines.
 */
interface IQorePQC {
    function pqcVerify(
        bytes calldata pubkey,
        bytes calldata signature,
        bytes calldata message
    ) external view returns (bool valid);

    function pqcKeyStatus(address account)
        external
        view
        returns (
            bool registered,
            uint8 algorithmId,
            bytes memory pubkey,
            bool possessionProven
        );
}

/**
 * @title BountyEscrow
 * @notice Post-quantum code-audit and bounty settlement escrow for QoreEscrow AI on QoreChain (Chain ID 9800).
 *         Enforces ML-DSA-87 contributor identity & proof-of-possession (0x...0a01 / 0x...0a02),
 *         binds canonical claim parameters + per-contributor nonces on-chain to prevent replay/spoofing,
 *         anchors ML-KEM-1024 QoreSeal encrypted audit report digests, and enforces autonomous
 *         agent per-tx / daily payout caps with qorex://propose human-in-the-loop escalation.
 */
contract BountyEscrow {
    // Lowercase static precompile addresses on QoreChain EVM (qorechain-diana)
    address public constant PQC_VERIFY_PRECOMPILE = 0x0000000000000000000000000000000000000a01;
    address public constant PQC_KEY_STATUS_PRECOMPILE = 0x0000000000000000000000000000000000000a02;
    uint8 public constant ALGORITHM_ML_DSA_87 = 1;
    uint256 public constant ML_DSA_87_PUBKEY_LEN = 2592;

    enum SubmissionStatus {
        Pending,
        Settled,
        Escalated,
        Rejected
    }

    struct Bounty {
        uint256 id;
        address owner;
        string repoSlug;
        uint256 totalFunded;
        uint256 remainingBalance;
        uint256 agentPerTxCap;
        bool active;
    }

    struct AuditSubmission {
        bytes32 id;
        uint256 bountyId;
        address contributor;
        bytes32 qoreSealDigest;      // SHAKE-256 of ML-KEM-1024 encrypted QoreSeal audit report
        bytes32 cbomFindingsHash;    // Deterministic CBOM + static triage hash
        uint256 requestedPayout;
        uint8 severityScore;         // 0-100 AI + CBOM severity score
        bool pqcVerified;
        SubmissionStatus status;
        uint256 timestamp;
    }

    address public owner;
    address public authorizedAgent; // Separate x/abstractaccount smart-account or delegated relayer
    uint256 public nextBountyId = 1;
    uint256 public dailyAgentCap;
    uint256 public dailySpent;
    uint256 public lastResetDay;
    uint256 private _locked = 1;

    mapping(uint256 => Bounty) public bounties;
    mapping(bytes32 => AuditSubmission) public submissions;
    mapping(address => uint256) public contributorNonces;
    bytes32[] public submissionIds;

    event BountyCreated(
        uint256 indexed bountyId,
        address indexed owner,
        string repoSlug,
        uint256 fundedAmount,
        uint256 agentPerTxCap
    );

    event BountyClosed(uint256 indexed bountyId, address indexed owner, uint256 refundedAmount);

    event AuditSubmitted(
        bytes32 indexed submissionId,
        uint256 indexed bountyId,
        address indexed contributor,
        bytes32 qoreSealDigest,
        bytes32 cbomFindingsHash,
        uint256 requestedPayout,
        uint8 severityScore,
        bool pqcVerified
    );

    event AuditPayoutSettled(
        bytes32 indexed submissionId,
        uint256 indexed bountyId,
        address indexed contributor,
        uint256 amount,
        bool byOwnerEscalation
    );

    event PayoutEscalatedToQoreX(
        bytes32 indexed submissionId,
        uint256 indexed bountyId,
        uint256 requestedPayout,
        uint256 agentCap,
        string reason
    );

    event SubmissionRejected(
        bytes32 indexed submissionId,
        uint256 indexed bountyId,
        string reason
    );

    event AgentPolicyUpdated(address indexed newAgent, uint256 newDailyCap);

    modifier onlyOwner() {
        require(msg.sender == owner, "BountyEscrow: caller is not owner");
        _;
    }

    modifier onlyAgentOrOwner() {
        require(
            msg.sender == authorizedAgent || msg.sender == owner,
            "BountyEscrow: unauthorized executor"
        );
        _;
    }

    modifier nonReentrant() {
        require(_locked == 1, "BountyEscrow: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address _authorizedAgent, uint256 _dailyAgentCap) {
        require(
            _authorizedAgent != address(0) && _authorizedAgent != msg.sender,
            "BountyEscrow: agent must be distinct non-zero address"
        );
        owner = msg.sender;
        authorizedAgent = _authorizedAgent;
        dailyAgentCap = _dailyAgentCap;
        lastResetDay = block.timestamp / 1 days;
    }

    /**
     * @notice Verifies that `account` has a registered PQC key with `possessionProven == true`
     *         via QoreChain's 0x...0a02 precompile (v3.2.4+ 4-value ABI).
     */
    function verifyAccountPqcStatus(address account)
        public
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven)
    {
        return IQorePQC(PQC_KEY_STATUS_PRECOMPILE).pqcKeyStatus(account);
    }

    /**
     * @notice Verifies a raw ML-DSA-87 signature against QoreChain's 0x...0a01 precompile.
     */
    function verifyMlDsaSignature(
        bytes calldata pubkey,
        bytes calldata signature,
        bytes calldata message
    ) public view returns (bool) {
        return IQorePQC(PQC_VERIFY_PRECOMPILE).pqcVerify(pubkey, signature, message);
    }

    function updateAgentPolicy(address _newAgent, uint256 _newDailyCap) external onlyOwner {
        require(
            _newAgent != address(0) && _newAgent != owner,
            "BountyEscrow: agent must be distinct non-zero address"
        );
        authorizedAgent = _newAgent;
        dailyAgentCap = _newDailyCap;
        emit AgentPolicyUpdated(_newAgent, _newDailyCap);
    }

    /**
     * @notice Owner creates and funds a bounty inside a Scoped EVM Authorization Window.
     */
    function createBounty(string calldata repoSlug, uint256 agentPerTxCap)
        external
        payable
        onlyOwner
        returns (uint256 bountyId)
    {
        require(msg.value > 0, "BountyEscrow: must fund > 0 QOR");
        bountyId = nextBountyId++;
        bounties[bountyId] = Bounty({
            id: bountyId,
            owner: msg.sender,
            repoSlug: repoSlug,
            totalFunded: msg.value,
            remainingBalance: msg.value,
            agentPerTxCap: agentPerTxCap,
            active: true
        });

        emit BountyCreated(bountyId, msg.sender, repoSlug, msg.value, agentPerTxCap);
    }

    /**
     * @notice Owner closes an active bounty and withdraws any unallocated remaining QOR.
     */
    function closeAndWithdrawBounty(uint256 bountyId) external onlyOwner nonReentrant {
        Bounty storage b = bounties[bountyId];
        require(b.active, "BountyEscrow: bounty already inactive");
        b.active = false;
        uint256 refund = b.remainingBalance;
        b.remainingBalance = 0;

        if (refund > 0) {
            (bool sent, ) = payable(owner).call{value: refund}("");
            require(sent, "BountyEscrow: refund failed");
        }

        emit BountyClosed(bountyId, owner, refund);
    }

    /**
     * @notice Computes the canonical claim digest bound to chainId, contract address,
     *         all submission parameters, and the contributor's current nonce.
     */
    function computeClaimDigest(
        uint256 bountyId,
        address contributor,
        bytes32 qoreSealDigest,
        bytes32 cbomFindingsHash,
        uint256 requestedPayout,
        uint8 severityScore,
        uint256 nonce
    ) public view returns (bytes32) {
        return keccak256(
            abi.encode(
                block.chainid,
                address(this),
                bountyId,
                contributor,
                qoreSealDigest,
                cbomFindingsHash,
                requestedPayout,
                severityScore,
                nonce
            )
        );
    }

    /**
     * @notice Anchors an ML-KEM-1024 QoreSeal encrypted audit report and verifies the contributor's
     *         ML-DSA-87 key registration (possessionProven == true) and signature over the
     *         on-chain constructed canonical claim message via 0x...0a01 & 0x...0a02.
     */
    function submitAuditReport(
        uint256 bountyId,
        address contributor,
        bytes32 qoreSealDigest,
        bytes32 cbomFindingsHash,
        uint256 requestedPayout,
        uint8 severityScore,
        bytes calldata mlDsaSignature
    ) external returns (bytes32 submissionId) {
        Bounty storage b = bounties[bountyId];
        require(b.active, "BountyEscrow: bounty inactive");
        require(contributor != address(0), "BountyEscrow: invalid contributor");
        require(severityScore <= 100, "BountyEscrow: invalid severity");
        require(
            requestedPayout > 0 && requestedPayout <= b.remainingBalance,
            "BountyEscrow: invalid payout"
        );

        // 1. Verify contributor has registered ML-DSA-87 key with Proof of Possession (0x...0a02)
        (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven) =
            IQorePQC(PQC_KEY_STATUS_PRECOMPILE).pqcKeyStatus(contributor);
        require(
            registered && possessionProven && algorithmId == ALGORITHM_ML_DSA_87 && pubkey.length == ML_DSA_87_PUBKEY_LEN,
            "BountyEscrow: contributor ML-DSA-87 PoP not proven"
        );

        // 2. Derive replay-proof canonical claim digest & domain-prefixed message on-chain
        uint256 nonce = contributorNonces[contributor]++;
        submissionId = computeClaimDigest(
            bountyId,
            contributor,
            qoreSealDigest,
            cbomFindingsHash,
            requestedPayout,
            severityScore,
            nonce
        );
        require(submissions[submissionId].timestamp == 0, "BountyEscrow: duplicate submission");

        bytes memory canonicalMessage = abi.encodePacked(
            "qorechain-msg-v1|qorechain-diana|",
            submissionId
        );

        // 3. Verify contributor's ML-DSA-87 signature against 0x...0a01 precompile
        bool sigValid = IQorePQC(PQC_VERIFY_PRECOMPILE).pqcVerify(
            pubkey,
            mlDsaSignature,
            canonicalMessage
        );
        require(sigValid, "BountyEscrow: invalid ML-DSA-87 signature");

        submissions[submissionId] = AuditSubmission({
            id: submissionId,
            bountyId: bountyId,
            contributor: contributor,
            qoreSealDigest: qoreSealDigest,
            cbomFindingsHash: cbomFindingsHash,
            requestedPayout: requestedPayout,
            severityScore: severityScore,
            pqcVerified: true,
            status: SubmissionStatus.Pending,
            timestamp: block.timestamp
        });
        submissionIds.push(submissionId);

        emit AuditSubmitted(
            submissionId,
            bountyId,
            contributor,
            qoreSealDigest,
            cbomFindingsHash,
            requestedPayout,
            severityScore,
            true
        );
    }

    /**
     * @notice Autonomous settlement called by x/abstractaccount agent via MsgExecuteEVM.
     *         If payout exceeds agentPerTxCap or dailyAgentCap, transitions to Escalated
     *         so the owner can sign off via qorex://propose.
     */
    function releaseAuditPayout(bytes32 submissionId) external onlyAgentOrOwner nonReentrant {
        AuditSubmission storage sub = submissions[submissionId];
        require(sub.timestamp != 0, "BountyEscrow: submission not found");
        require(sub.status == SubmissionStatus.Pending, "BountyEscrow: not pending");
        require(sub.pqcVerified, "BountyEscrow: PQC not verified");

        Bounty storage b = bounties[sub.bountyId];
        require(b.active, "BountyEscrow: bounty inactive");
        require(b.remainingBalance >= sub.requestedPayout, "BountyEscrow: insufficient bounty funds");

        uint256 currentDay = block.timestamp / 1 days;
        if (currentDay > lastResetDay) {
            dailySpent = 0;
            lastResetDay = currentDay;
        }

        // Enforce SpendingRule guardrails on-chain for autonomous agent calls
        if (msg.sender == authorizedAgent) {
            if (sub.requestedPayout > b.agentPerTxCap) {
                sub.status = SubmissionStatus.Escalated;
                emit PayoutEscalatedToQoreX(
                    submissionId,
                    sub.bountyId,
                    sub.requestedPayout,
                    b.agentPerTxCap,
                    "Exceeds per-tx agent cap; escalated to qorex://propose"
                );
                return;
            }
            if (sub.requestedPayout > dailyAgentCap || dailySpent > dailyAgentCap - sub.requestedPayout) {
                sub.status = SubmissionStatus.Escalated;
                emit PayoutEscalatedToQoreX(
                    submissionId,
                    sub.bountyId,
                    sub.requestedPayout,
                    dailyAgentCap,
                    "Exceeds daily agent cap; escalated to qorex://propose"
                );
                return;
            }
            dailySpent += sub.requestedPayout;
        }

        sub.status = SubmissionStatus.Settled;
        b.remainingBalance -= sub.requestedPayout;

        (bool sent, ) = payable(sub.contributor).call{value: sub.requestedPayout}("");
        require(sent, "BountyEscrow: transfer failed");

        emit AuditPayoutSettled(
            submissionId,
            sub.bountyId,
            sub.contributor,
            sub.requestedPayout,
            msg.sender == owner
        );
    }

    /**
     * @notice Human-in-the-loop owner approval for escalated over-cap payouts (via QoreX qorex://propose).
     */
    function approveEscalatedPayout(bytes32 submissionId) external onlyOwner nonReentrant {
        AuditSubmission storage sub = submissions[submissionId];
        require(sub.status == SubmissionStatus.Escalated, "BountyEscrow: not escalated");

        Bounty storage b = bounties[sub.bountyId];
        require(b.active, "BountyEscrow: bounty inactive");
        require(b.remainingBalance >= sub.requestedPayout, "BountyEscrow: insufficient bounty funds");

        sub.status = SubmissionStatus.Settled;
        b.remainingBalance -= sub.requestedPayout;

        (bool sent, ) = payable(sub.contributor).call{value: sub.requestedPayout}("");
        require(sent, "BountyEscrow: transfer failed");

        emit AuditPayoutSettled(submissionId, sub.bountyId, sub.contributor, sub.requestedPayout, true);
    }

    function rejectSubmission(bytes32 submissionId, string calldata reason) external onlyAgentOrOwner {
        AuditSubmission storage sub = submissions[submissionId];
        require(
            sub.status == SubmissionStatus.Pending || sub.status == SubmissionStatus.Escalated,
            "BountyEscrow: cannot reject"
        );
        sub.status = SubmissionStatus.Rejected;
        emit SubmissionRejected(submissionId, sub.bountyId, reason);
    }

    function getSubmissionCount() external view returns (uint256) {
        return submissionIds.length;
    }
}
