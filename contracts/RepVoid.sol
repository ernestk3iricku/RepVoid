pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract RepVoid is ZamaEthereumConfig {
    
    struct ReputationData {
        string did;                    
        euint32 encryptedScore;        
        uint256 socialInteractions;    
        uint256 defiTransactions;      
        string description;            
        address creator;               
        uint256 timestamp;             
        uint32 decryptedScore; 
        bool isVerified; 
    }
    

    mapping(string => ReputationData) public reputationData;
    
    string[] public dids;
    
    event ReputationDataCreated(string indexed did, address indexed creator);
    event DecryptionVerified(string indexed did, uint32 decryptedScore);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createReputationData(
        string calldata did,
        string calldata name,
        externalEuint32 encryptedScore,
        bytes calldata inputProof,
        uint256 socialInteractions,
        uint256 defiTransactions,
        string calldata description
    ) external {
        require(bytes(reputationData[did].did).length == 0, "Reputation data already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedScore, inputProof)), "Invalid encrypted input");
        
        reputationData[did] = ReputationData({
            did: did,
            encryptedScore: FHE.fromExternal(encryptedScore, inputProof),
            socialInteractions: socialInteractions,
            defiTransactions: defiTransactions,
            description: description,
            creator: msg.sender,
            timestamp: block.timestamp,
            decryptedScore: 0,
            isVerified: false
        });
        
        FHE.allowThis(reputationData[did].encryptedScore);
        
        FHE.makePubliclyDecryptable(reputationData[did].encryptedScore);
        
        dids.push(did);
        
        emit ReputationDataCreated(did, msg.sender);
    }
    
    function verifyDecryption(
        string calldata did, 
        bytes memory abiEncodedClearScore,
        bytes memory decryptionProof
    ) external {
        require(bytes(reputationData[did].did).length > 0, "Reputation data does not exist");
        require(!reputationData[did].isVerified, "Data already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(reputationData[did].encryptedScore);
        
        FHE.checkSignatures(cts, abiEncodedClearScore, decryptionProof);
        
        uint32 decodedScore = abi.decode(abiEncodedClearScore, (uint32));
        
        reputationData[did].decryptedScore = decodedScore;
        reputationData[did].isVerified = true;
        
        emit DecryptionVerified(did, decodedScore);
    }
    
    function getEncryptedScore(string calldata did) external view returns (euint32) {
        require(bytes(reputationData[did].did).length > 0, "Reputation data does not exist");
        return reputationData[did].encryptedScore;
    }
    
    function getReputationData(string calldata did) external view returns (
        string memory name,
        uint256 socialInteractions,
        uint256 defiTransactions,
        string memory description,
        address creator,
        uint256 timestamp,
        bool isVerified,
        uint32 decryptedScore
    ) {
        require(bytes(reputationData[did].did).length > 0, "Reputation data does not exist");
        ReputationData storage data = reputationData[did];
        
        return (
            data.did,
            data.socialInteractions,
            data.defiTransactions,
            data.description,
            data.creator,
            data.timestamp,
            data.isVerified,
            data.decryptedScore
        );
    }
    
    function getAllDIDs() external view returns (string[] memory) {
        return dids;
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}