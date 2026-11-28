import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const solc = require('../web/node_modules/solc');

const contractPath = path.resolve('contracts/BountyEscrow.sol');
const source = fs.readFileSync(contractPath, 'utf8');

const input = {
  language: 'Solidity',
  sources: {
    'BountyEscrow.sol': {
      content: source,
    },
  },
  settings: {
    viaIR: true,
    optimizer: {
      enabled: true,
      runs: 200,
    },
    evmVersion: 'paris',
    outputSelection: {
      '*': {
        '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'],
      },
    },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

if (output.errors) {
  const fatal = output.errors.filter((e) => e.severity === 'error');
  for (const err of output.errors) {
    console.log(`[${err.severity}] ${err.formattedMessage}`);
  }
  if (fatal.length > 0) {
    process.exit(1);
  }
}

const compiled = output.contracts['BountyEscrow.sol']['BountyEscrow'];
const artifact = {
  contractName: 'BountyEscrow',
  compilerVersion: solc.version(),
  precompiles: {
    pqcVerify: '0x0000000000000000000000000000000000000a01',
    pqcKeyStatus: '0x0000000000000000000000000000000000000a02',
  },
  abi: compiled.abi,
  bytecode: `0x${compiled.evm.bytecode.object}`,
};

const outDir = path.resolve('web/src/contracts');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'BountyEscrow.json');
fs.writeFileSync(outFile, JSON.stringify(artifact, null, 2));

console.log(`Compiled BountyEscrow.sol successfully -> ${outFile}`);
console.log(`Bytecode size: ${compiled.evm.bytecode.object.length / 2} bytes`);
console.log(`Precompile 0x...0a01 in runtime bytecode: ${compiled.evm.deployedBytecode.object.includes('0000000000000000000000000000000000000a01')}`);
console.log(`Precompile 0x...0a02 in runtime bytecode: ${compiled.evm.deployedBytecode.object.includes('0000000000000000000000000000000000000a02')}`);
