# Ghost Reputation Score

RepVoid is a pioneering project that aggregates social and DeFi behaviors to generate privacy-preserving reputation scores. Powered by **Zama's Fully Homomorphic Encryption technology**, it ensures that sensitive contribution histories remain confidential while still providing effective and actionable reputation insights.

## Addressing the Privacy Dilemma

In today’s digital landscape, individuals are often required to disclose personal contributions and behaviors to establish their credibility. This necessity leads to privacy concerns and compromises sensitive information. Users are often left vulnerable, exposing themselves to potential misuse of their data. The **Ghost Reputation Score** effectively addresses this dilemma by allowing users to build reputation without revealing their underlying data.

## FHE: The Key to Privacy

**Fully Homomorphic Encryption (FHE)** offers a revolutionary solution to the privacy challenges inherent in reputation scoring systems. By implementing **Zama's open-source libraries**, such as **Concrete**, **TFHE-rs**, or the **zama-fhe SDK**, we can perform computations on encrypted data without exposing the underlying values. This means users can participate in earning a reputation while ensuring their contributions and histories remain private and secure.

## Key Features

- **Data Encryption Aggregation:** Sensitive data is securely encrypted, ensuring that no detailed contribution history is disclosed during the reputation scoring process.
- **Weighted Homomorphic Computation:** The system computes reputation scores based on weighted contributions, allowing for nuanced evaluations without exposing any actual data.
- **Privacy Label Issuance:** Users receive privacy labels indicating their reputation scores while keeping their specific contributions confidential.
- **Cross-Chain Identity Management:** Seamlessly manage identities across multiple blockchain networks, enhancing flexibility and usability.

## Technology Stack

- **Zama's FHE SDK (Concrete, TFHE-rs)**
- Node.js
- Hardhat or Foundry
- Solidity for smart contracts

## Directory Structure

Here's the layout of the project:
RepVoid/
│
├── contracts/
│   └── RepVoid.sol
│
├── src/
│   └── index.js
│
├── scripts/
│   └── deploy.js
│
├── test/
│   └── RepVoid.test.js
│
├── package.json
└── README.md

## Installation Guide

To set up the **Ghost Reputation Score**, ensure you have Node.js and either Hardhat or Foundry installed on your machine. Follow these steps:

1. **Clone the repository** into your local environment (please do not use the `git clone` command).
2. Open your terminal and navigate to the project directory.
3. Run `npm install` to install the necessary dependencies, including Zama FHE libraries.

Ensure all dependencies are correctly set up before proceeding to the next steps.

## Build & Run Guide

After successfully installing the dependencies, you can compile, test, and run the project using the following commands:

- **Compile the smart contracts:**bash
    npx hardhat compile

- **Run the test suite:**bash
    npx hardhat test

- **Deploy the contract:**bash
    npx hardhat run scripts/deploy.js

### Example Usage

Here is a sample code snippet demonstrating how to interact with the `RepVoid` smart contract:javascript
const { ethers } = require("hardhat");

async function main() {
    const RepVoid = await ethers.getContractFactory("RepVoid");
    const repVoid = await RepVoid.deploy();

    await repVoid.deployed();
    console.log("RepVoid deployed to:", repVoid.address);

    const reputationScore = await repVoid.calculateReputation("userPublicKey");
    console.log("User Reputation Score: ", reputationScore.toString());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

In this example, we deploy the `RepVoid` contract and calculate a user's reputation score using their public key, showcasing the seamless integration of confidentiality in computing.

## Acknowledgements

### Powered by Zama

We would like to extend our gratitude to the Zama team for their pioneering work and for providing the open-source tools that make confidential blockchain applications possible. Their commitment to privacy and security is the foundation upon which this project thrives, allowing us to protect user data while enhancing their online reputation.