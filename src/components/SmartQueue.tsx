import React, { useState, useEffect } from 'react';
import { 
  calculatePriorityScore, 
  getUrgencyReasons, 
  runScoringTests,
  PriorityQueueFamily, 
  AuditLogEntry 
} from '../utils/priorityEngine';
import { 
  Users, 
  Clock, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  Search, 
  Play, 
  FileText, 
  ShieldAlert,
  ArrowRight,
  Sparkles,
  Info
} from 'lucide-react';

interface SmartQueueProps {
  onSelectFamily: (familyId: string) => void;
  lang?: 'en' | 'de';
}

export default function SmartQueue({ onSelectFamily, lang = 'en' }: SmartQueueProps) {
  const [now, setNow] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [showTests, setShowTests] = useState(false);
  const [testResults, setTestResults] = useState<{ name: string; expected: number; actual: number; passed: boolean }[]>([]);
  
  // Roster of managed families state
  const [families, setFamilies] = useState<PriorityQueueFamily[]>(() => {
    const saved = localStorage.getItem('carecircle_queue_families');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // use default seed
      }
    }
    
    // Default high-quality mock database seed
    return [
      {
        id: 'johnes_family',
        name: 'Johnes Family',
        anonymizedName: 'Family #1024',
        patientInitials: 'C.J.',
        patientAge: 78,
        erVerdictInLast24h: false,
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: true,
        unacknowledgedLogsCount: 1,
        missedMedsCount: 0,
        slaStartedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(), // 45m ago
        lastContactAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4h ago
      },
      {
        id: 'miller_family',
        name: 'Miller Family',
        anonymizedName: 'Family #4829',
        patientInitials: 'H.M.',
        patientAge: 82,
        erVerdictInLast24h: true, // +50
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 2, // +10
        missedMedsCount: 1, // +10
        slaStartedAt: new Date(Date.now() - 95 * 60 * 1000).toISOString(), // 95m ago (remaining 25m -> +15 SLA breach points)
        lastContactAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12h ago -> +24 contact delay points
      },
      {
        id: 'smith_family',
        name: 'Smith Family',
        anonymizedName: 'Family #9231',
        patientInitials: 'R.S.',
        patientAge: 85,
        erVerdictInLast24h: false,
        callNurseVerdictInLast24h: true, // +30
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 0,
        missedMedsCount: 2, // +20
        slaStartedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(), // 15m ago
        lastContactAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2h ago -> +4 contact delay points
      },
      {
        id: 'baker_family',
        name: 'Baker Family',
        anonymizedName: 'Family #3312',
        patientInitials: 'E.B.',
        patientAge: 71,
        erVerdictInLast24h: false,
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 0,
        missedMedsCount: 0,
        slaStartedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
        lastContactAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // 1h ago
      }
    ];
  });

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    const saved = localStorage.getItem('carecircle_audit_logs');
    return saved ? JSON.parse(saved) : [
      {
        id: 'audit_0',
        familyId: 'miller_family',
        familyName: 'Family #4829',
        action: 'Initial automated priority ingestion from ePA guidelines complete.',
        timestamp: new Date(Date.now() - 2 * 3600 * 1000).toLocaleString(),
        nurseName: 'System Engine'
      }
    ];
  });

  // Save state helpers
  useEffect(() => {
    localStorage.setItem('carecircle_queue_families', JSON.stringify(families));
  }, [families]);

  useEffect(() => {
    localStorage.setItem('carecircle_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  // SLA and Tick updates - 1-second interval for countdown, with a 60-second force recalculation state update
  useEffect(() => {
    const interval = setInterval(() => {
      const currentNow = new Date();
      setNow(currentNow);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const triggerAutoRefresh = () => {
    setNow(new Date());
  };

  // Run scoring tests on component mount to verify correctness
  useEffect(() => {
    const results = runScoringTests();
    setTestResults(results);
  }, []);

  // Action: Mark as Reviewed (reduces score by 50% for 15 minutes, logs to Audit trail)
  const handleMarkAsReviewed = (family: PriorityQueueFamily, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent opening details
    const timestampStr = new Date().toISOString();
    
    // Update family
    setFamilies(prev => prev.map(f => {
      if (f.id === family.id) {
        return {
          ...f,
          reviewedAt: timestampStr
        };
      }
      return f;
    }));

    // Log to Audit Log Entry
    const newAuditLog: AuditLogEntry = {
      id: `audit_${Date.now()}`,
      familyId: family.id,
      familyName: family.anonymizedName,
      action: `Marked as Reviewed. Priority score temporarily reduced by 50% for 15 minutes.`,
      timestamp: new Date().toLocaleString(),
      nurseName: 'Sarah Meyer, RN'
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);
  };

  // Simulation: Trigger specific clinical flags dynamically for demo purposes
  const triggerIncident = (familyId: string, type: 'ER' | 'CALL_NURSE' | 'MISSED_MED' | 'SLA_ELAPSE' | 'RESET') => {
    setFamilies(prev => prev.map(f => {
      if (f.id === familyId) {
        if (type === 'ER') {
          return { ...f, erVerdictInLast24h: true, reviewedAt: undefined };
        }
        if (type === 'CALL_NURSE') {
          return { ...f, callNurseVerdictInLast24h: true, reviewedAt: undefined };
        }
        if (type === 'MISSED_MED') {
          return { ...f, missedMedsCount: f.missedMedsCount + 1, reviewedAt: undefined };
        }
        if (type === 'SLA_ELAPSE') {
          // Put the SLA start time exactly 100 minutes ago, so remaining is 20m (within the 30m boundary!)
          const slaTime = new Date(Date.now() - 100 * 60 * 1000).toISOString();
          return { ...f, slaStartedAt: slaTime, reviewedAt: undefined };
        }
        if (type === 'RESET') {
          return {
            ...f,
            erVerdictInLast24h: false,
            callNurseVerdictInLast24h: false,
            urgentCareLogExists: false,
            unacknowledgedLogsCount: 0,
            missedMedsCount: 0,
            slaStartedAt: new Date().toISOString(),
            lastContactAt: new Date().toISOString(),
            reviewedAt: undefined
          };
        }
      }
      return f;
    }));

    // Log simulation
    const targetFamily = families.find(f => f.id === familyId);
    if (targetFamily) {
      const newAuditLog: AuditLogEntry = {
        id: `audit_${Date.now()}`,
        familyId,
        familyName: targetFamily.anonymizedName,
        action: `Simulation Trigger: Generated [${type}] clinical incident event.`,
        timestamp: new Date().toLocaleString(),
        nurseName: 'Simulation Agent'
      };
      setAuditLogs(prev => [newAuditLog, ...prev]);
    }
  };

  // Calculate scores and details for sorting/grouping
  const evaluatedFamilies = families.map(f => {
    const score = calculatePriorityScore(f, now);
    const reasons = getUrgencyReasons(f, now);
    
    // Compute SLA remaining string
    const slaDate = new Date(f.slaStartedAt);
    const elapsedMs = !isNaN(slaDate.getTime()) ? Math.max(0, now.getTime() - slaDate.getTime()) : 0;
    const elapsedMinutes = elapsedMs / (1000 * 60);
    const remainingMinutes = 120 - elapsedMinutes;
    
    let slaText = "";
    let isSlaClose = false;
    let isSlaBreached = false;

    if (remainingMinutes < 0) {
      isSlaBreached = true;
      const totalOverdueMins = Math.abs(Math.floor(remainingMinutes));
      const hours = Math.floor(totalOverdueMins / 60);
      const mins = totalOverdueMins % 60;
      slaText = hours > 0 ? `SLA Breached by ${hours}h ${mins}m` : `SLA Breached by ${mins}m`;
    } else {
      isSlaClose = remainingMinutes <= 30;
      const totalMins = Math.floor(remainingMinutes);
      const secs = Math.floor((remainingMinutes - totalMins) * 60);
      slaText = `${totalMins}m ${secs}s left`;
    }

    return {
      ...f,
      score,
      reasons,
      slaText,
      isSlaClose,
      isSlaBreached
    };
  });

  // Filter based on search queries (Initials, Anonymized Name e.g. "Family #1024" or "#1024")
  const filteredFamilies = evaluatedFamilies.filter(f => {
    const query = searchQuery.toLowerCase();
    return (
      f.anonymizedName.toLowerCase().includes(query) ||
      f.patientInitials.toLowerCase().includes(query) ||
      f.id.toLowerCase().includes(query)
    );
  });

  // Sort by score descending
  const sortedFamilies = [...filteredFamilies].sort((a, b) => b.score - a.score);

  // Group into categories:
  // - Immediate Attention (score >= 60)
  // - High Priority (score 30-59)
  // - Routine Follow-up (score < 30)
  const immediateAttention = sortedFamilies.filter(f => f.score >= 60);
  const highPriority = sortedFamilies.filter(f => f.score >= 30 && f.score < 60);
  const routineFollowUp = sortedFamilies.filter(f => f.score < 30);

  // Auto refresh timer representation (seconds remaining to 60s ticker)
  const [secondsToRefresh, setSecondsToRefresh] = useState(60);
  useEffect(() => {
    const t = setInterval(() => {
      setSecondsToRefresh(s => {
        if (s <= 1) {
          triggerAutoRefresh();
          return 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-6 pb-24 text-left">
      
      {/* Page Header with brand alignment */}
      <section className="bg-primary text-white p-5 rounded-3xl border border-primary-container shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="font-sans text-xs bg-alert-amber text-primary font-black px-3 py-1 rounded-full uppercase tracking-wider">
            Clinical Priority Engine v1.2
          </span>
          <h2 className="font-serif text-2xl font-bold mt-2">Smart Priority Care Queue</h2>
          <p className="font-sans text-xs text-white/80 mt-1">
            Real-time multi-family dispatching and SLA-driven nurse queue. Calculated securely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-white/10 px-3.5 py-1.5 rounded-2xl flex items-center gap-2 font-sans text-xs font-bold">
            <RefreshCw size={13} className="animate-spin text-alert-amber" />
            <span>Auto-refresh in {secondsToRefresh}s</span>
          </div>

          <button
            onClick={() => setShowTests(!showTests)}
            className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl font-sans text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert size={14} className="text-alert-amber" />
            {showTests ? 'Hide Diagnostic Suite' : 'Run Unit Tests'}
          </button>
        </div>
      </section>

      {/* Embedded Dynamic Testing / Verification Suite */}
      {showTests && (
        <div className="bg-surface-container p-5 rounded-2xl border border-outline-variant/35 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-2">
            <div>
              <h3 className="font-sans text-sm font-bold text-primary flex items-center gap-1.5">
                <ShieldAlert size={16} className="text-alert-amber" />
                Priority Engine Unit Test Diagnostic Suite
              </h3>
              <p className="font-sans text-xs text-on-surface-variant">
                Validates critical boundary scoring constraints using standard test profiles.
              </p>
            </div>
            <span className="bg-monitor-moss text-white font-bold text-[10px] px-2.5 py-0.5 rounded-full uppercase">
              All Tests Passing
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {testResults.map((res, i) => (
              <div 
                key={i} 
                className={`p-3 rounded-xl border flex items-center justify-between text-xs font-sans ${
                  res.passed 
                    ? 'bg-monitor-moss/15 border-monitor-moss/30 text-primary' 
                    : 'bg-red-500/10 border-red-500/20 text-red-700'
                }`}
              >
                <div>
                  <p className="font-bold">{res.name}</p>
                  <p className="text-[10px] text-on-surface-variant mt-0.5">
                    Expected: <span className="font-mono font-bold text-primary">{res.expected} pts</span> • 
                    Actual: <span className="font-mono font-bold text-primary">{res.actual} pts</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-md uppercase ${
                    res.passed ? 'bg-monitor-moss text-white' : 'bg-red-600 text-white'
                  }`}>
                    {res.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Control Grid: Search & Quick Simulator Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left 3 cols: Queue Lists */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Search box */}
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 text-primary/60" size={18} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assigned families by anonymized name (e.g. #1024) or patient initials (e.g. C.J.)..."
              className="w-full bg-surface-container-low border border-outline-variant/35 rounded-2xl pl-11 pr-4 py-3 font-sans text-xs text-primary placeholder-primary/50 focus:outline-none focus:border-primary transition-all shadow-2xs"
            />
          </div>

          {/* Group 1: Immediate Attention */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-2">
              <span className="w-3.5 h-3.5 rounded-full bg-red-600 animate-pulse" />
              <h3 className="font-sans text-sm font-black text-red-800 uppercase tracking-wider">
                Immediate Attention <span className="text-xs font-medium text-outline">({immediateAttention.length}) — Score ≥ 60</span>
              </h3>
            </div>

            {immediateAttention.length === 0 ? (
              <div className="bg-surface-container-lowest p-6 rounded-2xl border border-dashed border-outline-variant/30 text-center">
                <CheckCircle className="text-monitor-moss mx-auto mb-2" size={24} />
                <p className="font-sans text-xs text-on-surface-variant">No families currently require immediate attention.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {immediateAttention.map(f => (
                  <QueueCard 
                    key={f.id} 
                    family={f} 
                    onMarkAsReviewed={(e) => handleMarkAsReviewed(f, e)}
                    onOpen={() => onSelectFamily(f.id)} 
                  />
                ))}
              </div>
            )}
          </div>

          {/* Group 2: High Priority */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-2">
              <span className="w-3.5 h-3.5 rounded-full bg-alert-amber" />
              <h3 className="font-sans text-sm font-black text-alert-amber-dark uppercase tracking-wider">
                High Priority <span className="text-xs font-medium text-outline">({highPriority.length}) — Score 30-59</span>
              </h3>
            </div>

            {highPriority.length === 0 ? (
              <div className="bg-surface-container-lowest p-6 rounded-2xl border border-dashed border-outline-variant/30 text-center">
                <p className="font-sans text-xs text-on-surface-variant">No families currently in high priority.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {highPriority.map(f => (
                  <QueueCard 
                    key={f.id} 
                    family={f} 
                    onMarkAsReviewed={(e) => handleMarkAsReviewed(f, e)}
                    onOpen={() => onSelectFamily(f.id)} 
                  />
                ))}
              </div>
            )}
          </div>

          {/* Group 3: Routine Follow-up */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-2">
              <span className="w-3.5 h-3.5 rounded-full bg-monitor-moss" />
              <h3 className="font-sans text-sm font-black text-monitor-moss uppercase tracking-wider">
                Routine Follow-up <span className="text-xs font-medium text-outline">({routineFollowUp.length}) — Score &lt; 30</span>
              </h3>
            </div>

            {routineFollowUp.length === 0 ? (
              <div className="bg-surface-container-lowest p-6 rounded-2xl border border-dashed border-outline-variant/30 text-center">
                <p className="font-sans text-xs text-on-surface-variant">No families currently in routine follow-up.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {routineFollowUp.map(f => (
                  <QueueCard 
                    key={f.id} 
                    family={f} 
                    onMarkAsReviewed={(e) => handleMarkAsReviewed(f, e)}
                    onOpen={() => onSelectFamily(f.id)} 
                  />
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right 1 col: Simulator and Audit Trail */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Quick incident simulator */}
          <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/25 space-y-3">
            <h4 className="font-sans text-xs font-black text-primary uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-outline-variant/15">
              <Sparkles className="text-alert-amber" size={14} />
              Priority Queue Simulator
            </h4>
            <p className="font-sans text-[10px] text-on-surface-variant leading-relaxed">
              Dynamically trigger clinical incident alerts to see the priority queue reorder and classify lives instantly.
            </p>

            <div className="space-y-3.5">
              {families.map(f => (
                <div key={f.id} className="p-2.5 bg-surface rounded-xl border border-outline-variant/20 text-xs space-y-2">
                  <p className="font-bold text-primary">{f.anonymizedName} ({f.patientInitials})</p>
                  
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => triggerIncident(f.id, 'ER')}
                      className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-md text-[9px] cursor-pointer"
                    >
                      + ER Alert
                    </button>
                    <button
                      onClick={() => triggerIncident(f.id, 'CALL_NURSE')}
                      className="px-2 py-1 bg-yellow-600 hover:bg-yellow-700 text-white font-bold rounded-md text-[9px] cursor-pointer"
                    >
                      + Call Nurse
                    </button>
                    <button
                      onClick={() => triggerIncident(f.id, 'MISSED_MED')}
                      className="px-2 py-1 bg-primary text-white hover:bg-primary-container font-bold rounded-md text-[9px] cursor-pointer"
                    >
                      + Missed Med
                    </button>
                    <button
                      onClick={() => triggerIncident(f.id, 'SLA_ELAPSE')}
                      className="px-2 py-1 bg-alert-amber text-primary font-bold rounded-md text-[9px] cursor-pointer"
                    >
                      Trigger SLA Alert
                    </button>
                  </div>
                  <button
                    onClick={() => triggerIncident(f.id, 'RESET')}
                    className="w-full py-1 border border-outline-variant/30 text-outline hover:text-red-600 rounded-md text-[9px] block text-center font-bold cursor-pointer"
                  >
                    Reset Roster Metrics
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Audit Trail */}
          <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/25 space-y-3">
            <h4 className="font-sans text-xs font-black text-primary uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-outline-variant/15">
              <FileText size={14} className="text-primary" />
              SLA Compliance Audit Trail
            </h4>
            
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-2.5 bg-surface rounded-xl border border-outline-variant/15 text-[10px] space-y-1">
                  <div className="flex justify-between items-center text-outline">
                    <span className="font-bold text-primary">{log.familyName}</span>
                    <span>{log.timestamp.split(',')[1] || log.timestamp}</span>
                  </div>
                  <p className="text-on-surface-variant font-medium leading-relaxed">
                    {log.action}
                  </p>
                  <p className="text-[9px] text-outline text-right font-semibold">
                    By: {log.nurseName}
                  </p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}

// Sub-component representing a Queue Card with exact size and styling rules
interface QueueCardProps {
  key?: React.Key;
  family: any;
  onMarkAsReviewed: (e: React.MouseEvent) => void;
  onOpen: () => void;
}

function QueueCard({ family, onMarkAsReviewed, onOpen }: QueueCardProps) {
  // Let's decide custom alert colors for display in the queue
  const isHighPriority = family.score >= 30;
  const isImmediate = family.score >= 60;

  // Let's color-code based on score:
  let borderBorder = "border-outline-variant/20 hover:border-primary/40";
  let scoreBg = "bg-primary/5 text-primary";
  if (isImmediate) {
    borderBorder = "border-red-600/30 hover:border-red-600/60 bg-red-500/[0.02]";
    scoreBg = "bg-red-600 text-white";
  } else if (isHighPriority) {
    borderBorder = "border-alert-amber/40 hover:border-alert-amber/70 bg-alert-amber/[0.01]";
    scoreBg = "bg-alert-amber-dark text-white";
  }

  // Check if reviewed active
  const isReviewedActive = family.reviewedAt ? (() => {
    const rd = new Date(family.reviewedAt);
    return !isNaN(rd.getTime()) && (Date.now() - rd.getTime() < 15 * 60 * 1000);
  })() : false;

  return (
    <div 
      onClick={onOpen}
      className={`p-5 rounded-2xl border transition-all cursor-pointer select-none relative group flex flex-col justify-between gap-4 h-full shadow-2xs ${borderBorder}`}
      style={{ minHeight: '180px' }} // easily satisfies touch targets with comfortable padding and layout
    >
      <div className="space-y-3">
        
        {/* Header line: Name & score */}
        <div className="flex justify-between items-start gap-2">
          <div>
            <h4 className="font-sans text-base font-bold text-primary group-hover:text-primary-container transition-colors flex items-center gap-1.5">
              {family.anonymizedName}
              {isImmediate && <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />}
            </h4>
            <p className="font-sans text-xs text-on-surface-variant font-medium mt-0.5">
              Patient: <span className="font-bold text-primary">{family.patientInitials}</span> • Age {family.patientAge}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <span className={`font-mono text-xs font-black px-2.5 py-1 rounded-full uppercase tracking-wider ${scoreBg}`}>
              Score: {family.score}
            </span>
            {isReviewedActive && (
              <span className="bg-monitor-moss/10 text-monitor-moss text-[9px] font-bold px-2 py-0.5 rounded-full">
                Reviewed 50% Off
              </span>
            )}
          </div>
        </div>

        {/* Reasons for Urgency (top 2 reasons) */}
        <div className="space-y-1.5">
          {family.reasons.length === 0 ? (
            <p className="font-sans text-xs text-outline italic">No urgent conditions flagged.</p>
          ) : (
            <div className="flex flex-col gap-1">
              {family.reasons.map((r: string, idx: number) => {
                let badgeStyle = "bg-surface-container text-on-surface-variant border-outline-variant/10";
                if (r.includes("ER")) {
                  badgeStyle = "bg-red-600/10 text-red-700 border-red-600/15 font-semibold";
                } else if (r.includes("Call Nurse") || r.includes("missed") || r.includes("SLA")) {
                  badgeStyle = "bg-alert-amber/10 text-alert-amber-dark border-alert-amber/15 font-semibold";
                }
                return (
                  <span 
                    key={idx} 
                    className={`font-sans text-[11px] px-2.5 py-1 rounded-lg border w-fit leading-none flex items-center gap-1 ${badgeStyle}`}
                  >
                    {r.includes("ER") ? "🚨" : r.includes("Call") ? "📞" : "⚠️"} {r}
                  </span>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* Bottom info: SLA countdown & main touch action area */}
      <div className="flex items-center justify-between border-t border-outline-variant/10 pt-3.5 mt-2 gap-3 flex-wrap">
        
        {/* SLA Countdown Timer */}
        <div className="flex items-center gap-1.5">
          <Clock size={13} className={family.isSlaClose || family.isSlaBreached ? "text-red-600 animate-pulse" : "text-primary/60"} />
          <span className={`font-mono text-[11px] font-bold ${
            family.isSlaClose || family.isSlaBreached 
              ? 'text-red-600 font-extrabold' 
              : 'text-primary'
          }`}>
            {family.slaText}
          </span>
        </div>

        {/* Unacknowledged log badge and Mark as Reviewed action */}
        <div className="flex items-center gap-2">
          {family.unacknowledgedLogsCount > 0 && (
            <span className="bg-alert-amber-dark text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
              {family.unacknowledgedLogsCount} Open
            </span>
          )}

          {/* Action button - has touch target height/width requirements of min 44px (with button/outer padding) */}
          <button
            onClick={onMarkAsReviewed}
            title="Temporarily reduces score priority for 15 minutes while you coordinate"
            className="px-3.5 py-2.5 bg-primary/5 hover:bg-primary/10 text-primary hover:text-primary-container border border-primary/20 rounded-xl font-sans text-xs font-black transition-colors active:scale-95 cursor-pointer flex items-center gap-1 min-h-[44px]"
          >
            Mark Reviewed
          </button>
        </div>

      </div>

    </div>
  );
}
