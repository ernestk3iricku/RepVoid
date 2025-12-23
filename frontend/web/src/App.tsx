import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface GhostScore {
  id: number;
  name: string;
  identity: string;
  reputation: string;
  timestamp: number;
  creator: string;
  publicValue1: number;
  publicValue2: number;
  isVerified?: boolean;
  decryptedValue?: number;
  encryptedValueHandle?: string;
  description: string;
}

interface ScoreAnalysis {
  trustScore: number;
  activityIndex: number;
  consistency: number;
  riskLevel: number;
  growthPotential: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [scores, setScores] = useState<GhostScore[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingScore, setCreatingScore] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newScoreData, setNewScoreData] = useState({ name: "", identity: "", score: "", description: "" });
  const [selectedScore, setSelectedScore] = useState<GhostScore | null>(null);
  const [decryptedData, setDecryptedData] = useState<{ reputation: number | null }>({ reputation: null });
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showConnectPrompt, setShowConnectPrompt] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [stats, setStats] = useState({ total: 0, verified: 0, average: 0, recent: 0 });

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting} = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) {
        return;
      }
      
      if (isInitialized) {
        return;
      }
      
      if (fhevmInitializing) {
        return;
      }
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error(error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setScores([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const scoresList: GhostScore[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          scoresList.push({
            id: parseInt(businessId.replace('score-', '')) || Date.now(),
            name: businessData.name,
            identity: businessId,
            reputation: businessId,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0,
            description: businessData.description
          });
        } catch (e) {
          console.error(e);
        }
      }
      
      setScores(scoresList);
      updateStats(scoresList);
      if (scoresList.length > 0) {
        addHistory(`Loaded ${scoresList.length} scores`);
      }
    } catch (e) {
      console.error(e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setScores([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const updateStats = (scoresList: GhostScore[]) => {
    const total = scoresList.length;
    const verified = scoresList.filter(s => s.isVerified).length;
    const average = total > 0 
      ? scoresList.reduce((sum, s) => sum + s.publicValue1, 0) / total 
      : 0;
    const recent = scoresList.filter(s => 
      Date.now()/1000 - s.timestamp < 60 * 60 * 24 * 7
    ).length;
    
    setStats({ total, verified, average, recent });
  };

  const addHistory = (action: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setHistory(prev => [`[${timestamp}] ${action}`, ...prev.slice(0, 9)]);
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createScore = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingScore(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating score with FHE" });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("No contract");
      
      const scoreValue = parseInt(newScoreData.score) || 0;
      const businessId = `score-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, scoreValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newScoreData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        Math.floor(Math.random() * 100),
        Math.floor(Math.random() * 10),
        newScoreData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Confirming transaction" });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Score created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      addHistory(`Created score: ${newScoreData.name}`);
      setShowCreateModal(false);
      setNewScoreData({ name: "", identity: "", score: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Creation failed";
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingScore(false); 
    }
  };

  const handleDecryptClick = async (businessId: string) => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(businessId);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption" });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      addHistory(`Decrypted score: ${businessId}`);
      
      setTransactionStatus({ visible: true, status: "success", message: "Decryption verified!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const analyzeScore = (score: GhostScore, decryptedReputation: number | null): ScoreAnalysis => {
    const reputation = score.isVerified ? (score.decryptedValue || 0) : (decryptedReputation || score.publicValue1 || 50);
    const activity = score.publicValue1 || 50;
    const consistency = score.publicValue2 || 5;
    
    const baseTrust = Math.min(100, Math.round((reputation * 0.6 + activity * 0.4) * 1.2));
    const timeFactor = Math.max(0.7, Math.min(1.3, 1 - (Date.now()/1000 - score.timestamp) / (60 * 60 * 24 * 30)));
    const trustScore = Math.round(baseTrust * timeFactor);
    
    const activityIndex = Math.round(activity * 1.5);
    const consistencyScore = Math.round(consistency * 10 + Math.log(reputation + 1) * 5);
    
    const riskLevel = Math.max(10, Math.min(90, 100 - (reputation * 0.2 + consistency * 8)));
    const growthPotential = Math.min(95, Math.round((reputation * 0.5 + activity * 0.3 + consistency * 0.2) * 1.8));

    return {
      trustScore,
      activityIndex,
      consistency: consistencyScore,
      riskLevel,
      growthPotential
    };
  };

  const renderChart = (score: GhostScore, decryptedReputation: number | null) => {
    const analysis = analyzeScore(score, decryptedReputation);
    
    return (
      <div className="analysis-chart">
        <div className="chart-row">
          <div className="chart-label">Trust Score</div>
          <div className="chart-bar">
            <div 
              className="bar-fill" 
              style={{ width: `${analysis.trustScore}%` }}
            >
              <span className="bar-value">{analysis.trustScore}</span>
            </div>
          </div>
        </div>
        <div className="chart-row">
          <div className="chart-label">Activity Index</div>
          <div className="chart-bar">
            <div 
              className="bar-fill" 
              style={{ width: `${Math.min(100, analysis.activityIndex)}%` }}
            >
              <span className="bar-value">{analysis.activityIndex}</span>
            </div>
          </div>
        </div>
        <div className="chart-row">
          <div className="chart-label">Consistency</div>
          <div className="chart-bar">
            <div 
              className="bar-fill" 
              style={{ width: `${analysis.consistency}%` }}
            >
              <span className="bar-value">{analysis.consistency}</span>
            </div>
          </div>
        </div>
        <div className="chart-row">
          <div className="chart-label">Risk Level</div>
          <div className="chart-bar">
            <div 
              className="bar-fill risk" 
              style={{ width: `${analysis.riskLevel}%` }}
            >
              <span className="bar-value">{analysis.riskLevel}</span>
            </div>
          </div>
        </div>
        <div className="chart-row">
          <div className="chart-label">Growth Potential</div>
          <div className="chart-bar">
            <div 
              className="bar-fill growth" 
              style={{ width: `${analysis.growthPotential}%` }}
            >
              <span className="bar-value">{analysis.growthPotential}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderDashboard = () => {
    return (
      <div className="dashboard-panels">
        <div className="panel metal-panel">
          <h3>Total Scores</h3>
          <div className="stat-value">{stats.total}</div>
          <div className="stat-trend">+{stats.recent} this week</div>
        </div>
        
        <div className="panel metal-panel">
          <h3>Verified</h3>
          <div className="stat-value">{stats.verified}/{stats.total}</div>
          <div className="stat-trend">FHE Verified</div>
        </div>
        
        <div className="panel metal-panel">
          <h3>Avg Score</h3>
          <div className="stat-value">{stats.average.toFixed(1)}</div>
          <div className="stat-trend">Encrypted Data</div>
        </div>
      </div>
    );
  };

  const renderHistory = () => {
    return (
      <div className="history-panel">
        <h3>Recent Activity</h3>
        <div className="history-list">
          {history.length === 0 ? (
            <p className="no-history">No activity yet</p>
          ) : (
            history.map((item, index) => (
              <div className="history-item" key={index}>
                {item}
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Loading Ghost Reputation</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>Ghost Reputation</h1>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet" : !isInitialized ? "Initializing" : ""}
          >
            + New Score
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      {!isConnected && (
        <div className="connection-banner">
          <div className="banner-content">
            <span className="banner-icon">🔐</span>
            <div className="banner-text">
              Connect wallet to enable FHE operations
            </div>
            <button 
              className="banner-close" 
              onClick={() => setShowConnectPrompt(false)}
            >
              ×
            </button>
          </div>
        </div>
      )}
      
      {showConnectPrompt && (
        <div className="modal-overlay">
          <div className="connect-prompt-modal">
            <div className="modal-header">
              <h2>Connect Required</h2>
              <button onClick={() => setShowConnectPrompt(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="connect-icon">🔐</div>
              <p>Connect wallet to:</p>
              
              <div className="connect-steps">
                <div className="step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>Create Scores</h4>
                    <p>Generate encrypted reputation scores</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h4>Decrypt Data</h4>
                    <p>Verify encrypted data on-chain</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h4>Analyze</h4>
                    <p>View detailed reputation analysis</p>
                  </div>
                </div>
              </div>
              
              <div className="wallet-connect-center">
                <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowConnectPrompt(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}
      
      <div className="main-content-container">
        <div className="dashboard-section">
          <h2>Reputation Dashboard</h2>
          {renderDashboard()}
          
          <div className="panel metal-panel full-width">
            <h3>FHE Process</h3>
            <div className="fhe-flow">
              <div className="flow-step">
                <div className="step-icon">1</div>
                <div className="step-content">
                  <h4>Encrypt</h4>
                  <p>Data encrypted with FHE</p>
                </div>
              </div>
              <div className="flow-arrow">→</div>
              <div className="flow-step">
                <div className="step-icon">2</div>
                <div className="step-content">
                  <h4>Store</h4>
                  <p>Encrypted data on-chain</p>
                </div>
              </div>
              <div className="flow-arrow">→</div>
              <div className="flow-step">
                <div className="step-icon">3</div>
                <div className="step-content">
                  <h4>Compute</h4>
                  <p>Homomorphic operations</p>
                </div>
              </div>
              <div className="flow-arrow">→</div>
              <div className="flow-step">
                <div className="step-icon">4</div>
                <div className="step-content">
                  <h4>Verify</h4>
                  <p>On-chain decryption proof</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="content-grid">
          <div className="scores-section">
            <div className="section-header">
              <h2>Reputation Scores</h2>
              <div className="header-actions">
                <button 
                  onClick={loadData} 
                  className="refresh-btn" 
                  disabled={isRefreshing}
                >
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>
            </div>
            
            {!isConnected && (
              <div className="view-only-notice">
                <div className="notice-icon">👀</div>
                <div className="notice-content">
                  <h4>View Only</h4>
                  <p>Connect wallet to:</p>
                  <ul>
                    <li>• Create encrypted scores</li>
                    <li>• Decrypt and verify data</li>
                    <li>• Full interaction</li>
                  </ul>
                </div>
              </div>
            )}
            
            <div className="scores-list">
              {scores.length === 0 ? (
                <div className="no-scores">
                  <p>No reputation scores</p>
                  <button 
                    className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                    onClick={handleCreateClick}
                    title={!isConnected ? "Connect wallet" : "Initializing"}
                  >
                    {!isConnected ? "Connect Wallet" : "Create Score"}
                  </button>
                </div>
              ) : scores.map((score, index) => (
                <div 
                  className={`score-item ${selectedScore?.id === score.id ? "selected" : ""} ${score.isVerified ? "verified" : ""}`} 
                  key={index}
                  onClick={() => setSelectedScore(score)}
                >
                  <div className="score-title">{score.name}</div>
                  <div className="score-meta">
                    <span>Activity: {score.publicValue1}</span>
                    <span>Created: {new Date(score.timestamp * 1000).toLocaleDateString()}</span>
                  </div>
                  <div className="score-status">
                    Status: {score.isVerified ? "✅ Verified" : "🔓 Encrypted"}
                    {score.isVerified && score.decryptedValue && (
                      <span className="verified-value">Score: {score.decryptedValue}</span>
                    )}
                  </div>
                  <div className="score-creator">Creator: {score.creator.substring(0, 6)}...{score.creator.substring(38)}</div>
                </div>
              ))}
            </div>
          </div>
          
          {renderHistory()}
        </div>
      </div>
      
      {showCreateModal && (
        <ModalCreateScore 
          onSubmit={createScore} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingScore} 
          scoreData={newScoreData} 
          setScoreData={setNewScoreData}
          isEncrypting={isEncrypting}
        />
      )}
      
      {selectedScore && (
        <ScoreDetailModal 
          score={selectedScore} 
          onClose={() => { 
            setSelectedScore(null); 
            setDecryptedData({ reputation: null }); 
          }} 
          decryptedData={decryptedData} 
          setDecryptedData={setDecryptedData} 
          isDecrypting={isDecrypting || fheIsDecrypting} 
          decryptData={() => handleDecryptClick(selectedScore.identity)}
          renderChart={renderChart}
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const ModalCreateScore: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  scoreData: any;
  setScoreData: (data: any) => void;
  isEncrypting: boolean;
}> = ({ onSubmit, onClose, creating, scoreData, setScoreData, isEncrypting }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'score') {
      const intValue = value.replace(/[^\d]/g, '');
      setScoreData({ ...scoreData, [name]: intValue });
    } else {
      setScoreData({ ...scoreData, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="create-score-modal">
        <div className="modal-header">
          <h2>New Reputation Score</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE Encryption</strong>
            <p>Reputation score encrypted with FHE (Integer only)</p>
          </div>
          
          <div className="form-group">
            <label>Name *</label>
            <input 
              type="text" 
              name="name" 
              value={scoreData.name} 
              onChange={handleChange} 
              placeholder="Enter name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Reputation Score (Integer) *</label>
            <input 
              type="number" 
              name="score" 
              value={scoreData.score} 
              onChange={handleChange} 
              placeholder="Enter score..." 
              step="1"
              min="0"
            />
            <div className="data-type-label">FHE Encrypted Integer</div>
          </div>
          
          <div className="form-group">
            <label>Description</label>
            <textarea 
              name="description" 
              value={scoreData.description} 
              onChange={handleChange} 
              placeholder="Enter description..." 
              rows={3}
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || isEncrypting || !scoreData.name || !scoreData.score} 
            className="submit-btn"
          >
            {creating || isEncrypting ? "Encrypting..." : "Create Score"}
          </button>
        </div>
      </div>
    </div>
  );
};

const ScoreDetailModal: React.FC<{
  score: GhostScore;
  onClose: () => void;
  decryptedData: { reputation: number | null };
  setDecryptedData: (value: { reputation: number | null }) => void;
  isDecrypting: boolean;
  decryptData: () => Promise<number | null>;
  renderChart: (score: GhostScore, decryptedReputation: number | null) => JSX.Element;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ score, onClose, decryptedData, setDecryptedData, isDecrypting, decryptData, renderChart, isConnected, isFhevmInitialized }) => {
  const handleDecrypt = async () => {
    if (!isConnected) {
      return;
    }
    
    if (!isFhevmInitialized) {
      return;
    }
    
    if (decryptedData.reputation !== null) { 
      setDecryptedData({ reputation: null }); 
      return; 
    }
    
    const decrypted = await decryptData();
    if (decrypted !== null) {
      setDecryptedData({ reputation: decrypted });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="score-detail-modal">
        <div className="modal-header">
          <h2>Score Details</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="score-info">
            <div className="info-item">
              <span>Name:</span>
              <strong>{score.name}</strong>
            </div>
            <div className="info-item">
              <span>Creator:</span>
              <strong>{score.creator.substring(0, 6)}...{score.creator.substring(38)}</strong>
            </div>
            <div className="info-item">
              <span>Created:</span>
              <strong>{new Date(score.timestamp * 1000).toLocaleDateString()}</strong>
            </div>
            <div className="info-item">
              <span>Public Activity:</span>
              <strong>{score.publicValue1}</strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Encrypted Reputation Score</h3>
            
            <div className="data-row">
              <div className="data-label">Score:</div>
              <div className="data-value">
                {score.isVerified && score.decryptedValue ? 
                  `${score.decryptedValue} (Verified)` : 
                  decryptedData.reputation !== null ? 
                  `${decryptedData.reputation} (Decrypted)` : 
                  "🔒 FHE Encrypted"
                }
              </div>
              {!isConnected ? (
                <button 
                  className="decrypt-btn disabled"
                  title="Connect wallet to decrypt"
                >
                  🔐 Connect
                </button>
              ) : !isFhevmInitialized ? (
                <button 
                  className="decrypt-btn disabled"
                  title="FHEVM initializing"
                >
                  ⏳ Initializing
                </button>
              ) : (
                <button 
                  className={`decrypt-btn ${(score.isVerified || decryptedData.reputation !== null) ? 'decrypted' : ''}`}
                  onClick={handleDecrypt} 
                  disabled={isDecrypting}
                >
                  {isDecrypting ? (
                    "🔓 Verifying"
                  ) : score.isVerified ? (
                    "✅ Verified"
                  ) : decryptedData.reputation !== null ? (
                    "🔄 Re-verify"
                  ) : (
                    "🔓 Verify"
                  )}
                </button>
              )}
            </div>
            
            <div className="fhe-info">
              <div className="fhe-icon">🔐</div>
              <div>
                <strong>FHE Self-Relaying</strong>
                <p>Data encrypted on-chain. Verify for offline decryption and on-chain proof.</p>
                {!isConnected && (
                  <p className="fhe-warning">⚠️ Connect wallet to decrypt</p>
                )}
                {isConnected && !isFhevmInitialized && (
                  <p className="fhe-warning">⚠️ FHEVM initializing</p>
                )}
              </div>
            </div>
          </div>
          
          {(score.isVerified || decryptedData.reputation !== null) && (
            <div className="analysis-section">
              <h3>Reputation Analysis</h3>
              {renderChart(score, decryptedData.reputation)}
              
              <div className="decrypted-values">
                <div className="value-item">
                  <span>Reputation Score:</span>
                  <strong>
                    {score.isVerified ? 
                      `${score.decryptedValue} (Verified)` : 
                      `${decryptedData.reputation} (Decrypted)`
                    }
                  </strong>
                  <span className={`data-badge ${score.isVerified ? 'verified' : 'local'}`}>
                    {score.isVerified ? 'Verified' : 'Local'}
                  </span>
                </div>
                <div className="value-item">
                  <span>Activity Score:</span>
                  <strong>{score.publicValue1}</strong>
                  <span className="data-badge public">Public</span>
                </div>
              </div>
            </div>
          )}
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
          {!score.isVerified && isConnected && isFhevmInitialized && (
            <button 
              onClick={handleDecrypt} 
              disabled={isDecrypting}
              className="verify-btn"
            >
              {isDecrypting ? "Verifying..." : "Verify on-chain"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;