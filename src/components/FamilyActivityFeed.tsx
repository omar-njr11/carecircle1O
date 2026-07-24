import { useState, useMemo } from 'react';
import { 
  Pill, 
  Heart, 
  Calendar, 
  FileText, 
  Stethoscope, 
  MessageSquare, 
  BarChart3, 
  UserPlus, 
  CheckCircle2, 
  RefreshCw, 
  Sparkles, 
  ChevronRight, 
  X, 
  Share2, 
  ShieldCheck, 
  Bell, 
  ArrowLeft 
} from 'lucide-react';
import { CareLogEntry, TriageSession, Message, FamilyMember, Role } from '../types';
import { 
  aggregateActivityFeed, 
  filterFeedItems, 
  groupFeedByDate, 
  FeedFilterType, 
  UnifiedFeedItem, 
  WeeklySummary 
} from '../utils/activityFeedEngine';

interface FamilyActivityFeedProps {
  careLogs?: CareLogEntry[];
  triageSessions?: TriageSession[];
  messages?: Message[];
  weeklySummaries?: WeeklySummary[];
  familyMembers?: FamilyMember[];
  viewerUserId?: string;
  onNavigateToCareLog?: (entryId?: string) => void;
  onNavigateToTriage?: (sessionId?: string) => void;
  onNavigateToMessages?: (messageId?: string) => void;
  onBackToHome?: () => void;
}

export default function FamilyActivityFeed({
  careLogs = [],
  triageSessions = [],
  messages = [],
  weeklySummaries = [],
  familyMembers = [],
  viewerUserId = 'joanna_user',
  onNavigateToCareLog,
  onNavigateToTriage,
  onNavigateToMessages,
  onBackToHome
}: FamilyActivityFeedProps) {
  const [activeFilter, setActiveFilter] = useState<FeedFilterType>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedSummary, setSelectedSummary] = useState<UnifiedFeedItem | null>(null);

  // Default fallback weekly summaries if none provided
  const effectiveSummaries: WeeklySummary[] = useMemo(() => {
    if (weeklySummaries && weeklySummaries.length > 0) return weeklySummaries;
    
    // Default seed weekly summaries
    const now = new Date();
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return [
      {
        id: 'summary_seed_1',
        familyId: 'johnes_family',
        weekStart: lastWeek.toISOString().slice(0, 10),
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        totalEntriesCount: 28,
        nurseReviewsCount: 8,
        contentPreview: `Week of ${lastWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} — 28 care entries logged, 8 nurse reviews completed. All medication schedules adhered to.`
      }
    ];
  }, [weeklySummaries]);

  // Aggregate and filter feed items
  const rawFeedItems = useMemo(() => {
    return aggregateActivityFeed({
      careLogs,
      triageSessions,
      messages,
      weeklySummaries: effectiveSummaries,
      familyMembers,
      viewerUserId
    });
  }, [careLogs, triageSessions, messages, effectiveSummaries, familyMembers, viewerUserId]);

  const filteredItems = useMemo(() => {
    return filterFeedItems(rawFeedItems, activeFilter);
  }, [rawFeedItems, activeFilter]);

  const dateGroupedFeed = useMemo(() => {
    return groupFeedByDate(filteredItems);
  }, [filteredItems]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 800);
  };

  const filterTabs: { key: FeedFilterType; label: string }[] = [
    { key: 'all', label: 'All Activity' },
    { key: 'care_logs', label: 'Care Logs' },
    { key: 'nurse_reviews', label: 'Nurse Reviews' },
    { key: 'messages', label: 'Messages' },
    { key: 'summaries', label: 'Weekly Summaries' }
  ];

  const handleItemClick = (item: UnifiedFeedItem) => {
    if (item.type === 'care_log' && onNavigateToCareLog) {
      onNavigateToCareLog(item.careLogEntryId);
    } else if (item.type === 'triage' && onNavigateToTriage) {
      onNavigateToTriage(item.triageSessionId);
    } else if (item.type === 'message' && onNavigateToMessages) {
      onNavigateToMessages(item.messageId);
    } else if (item.type === 'summary') {
      setSelectedSummary(item);
    }
  };

  // Icon mapping
  const renderItemIcon = (item: UnifiedFeedItem) => {
    switch (item.iconType) {
      case 'pill':
        return <Pill size={16} className="text-primary" />;
      case 'heart':
        return <Heart size={16} className="text-primary" />;
      case 'calendar':
        return <Calendar size={16} className="text-primary" />;
      case 'stethoscope':
        return <Stethoscope size={16} className="text-primary" />;
      case 'message':
        return <MessageSquare size={16} className="text-primary" />;
      case 'summary':
        return <BarChart3 size={16} className="text-primary" />;
      case 'user_plus':
        return <UserPlus size={16} className="text-primary" />;
      case 'note':
      default:
        return <FileText size={16} className="text-primary" />;
    }
  };

  // Avatar / Icon circle renderer
  const renderAvatarCircle = (item: UnifiedFeedItem) => {
    if (item.actorRole === 'nurse') {
      // Requirement 2: Nurse photo with Presence Ring
      // Presence Ring: 3px stroke Amber #E0B16E, offset 4px outside avatar, 8px outer glow at 30% opacity
      return (
        <div className="relative shrink-0 w-[48px] h-[48px] flex items-center justify-center">
          <div className="w-[42px] h-[42px] rounded-full overflow-hidden border-2 border-white shadow-xs z-10 bg-surface">
            <img 
              src={item.actorAvatar || "https://images.unsplash.com/photo-1594824813566-78a01103c200?w=150&auto=format&fit=crop&q=80"} 
              alt={item.actorName} 
              className="w-full h-full object-cover"
            />
          </div>
          {/* Presence Ring */}
          <div 
            className="absolute inset-0 rounded-full border-[3px] border-secondary pointer-events-none z-20 animate-pulse"
            style={{
              boxShadow: '0 0 8px rgba(224, 177, 110, 0.4)'
            }}
          />
        </div>
      );
    }

    if (item.actorRole === 'system') {
      // System: CareCircle icon mark in Light Sage circle
      return (
        <div className="w-[48px] h-[48px] rounded-full bg-light-sage/30 border border-light-sage/50 flex items-center justify-center shrink-0 shadow-2xs">
          <Sparkles size={22} className="text-primary" />
        </div>
      );
    }

    // Caregiver / Family: initials or profile photo
    const initials = item.actorName
      ? item.actorName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
      : 'JJ';

    return (
      <div className="w-[48px] h-[48px] rounded-full bg-light-sage/25 border border-light-sage/40 flex items-center justify-center text-primary font-bold text-base shrink-0 shadow-2xs">
        {initials}
      </div>
    );
  };

  // Verdict badge renderer with functional colors
  const renderVerdictBadge = (verdictColor?: 'moss_green' | 'amber_alert' | 'signal_red', verdictLabel?: string) => {
    if (!verdictColor || !verdictLabel) return null;

    let badgeBg = 'bg-monitor-moss/15 border-monitor-moss/30 text-monitor-moss';
    if (verdictColor === 'amber_alert') {
      badgeBg = 'bg-alert-amber-dark/15 border-alert-amber-dark/30 text-alert-amber-dark';
    } else if (verdictColor === 'signal_red') {
      badgeBg = 'bg-er-signal/15 border-er-signal/30 text-er-signal';
    }

    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeBg}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-current" />
        <span>{verdictLabel}</span>
      </span>
    );
  };

  return (
    <div className="space-y-4 pb-28 animate-fade-in text-left max-w-2xl mx-auto min-h-screen bg-surface-container-low">
      
      {/* Header & Back Action */}
      <div className="flex items-center justify-between pt-2 px-1">
        <button
          type="button"
          onClick={onBackToHome}
          className="flex items-center gap-1.5 font-sans text-xs font-bold text-primary hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Care Home</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Reload / Pull to refresh button */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-primary text-xs font-semibold cursor-pointer transition-all"
            title="Reload Feed"
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-secondary' : ''} />
            <span>{isRefreshing ? 'Updating...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Main Title Banner */}
      <div className="space-y-1 bg-surface-container-low p-6 rounded-3xl border border-outline-variant/20 shadow-xs relative overflow-hidden">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="font-bold text-[28px] text-primary tracking-tight leading-tight">
              Family Activity Feed
            </h1>
            <p className="font-normal text-[15px] text-primary-container leading-relaxed pt-1">
              Real-time updates, nurse reviews, and care summaries for your care circle
            </p>
          </div>
        </div>
      </div>

      {/* Requirement 4: Filter Tabs (Horizontal Scroll, 56px Height) */}
      <div className="h-[56px] flex items-center overflow-x-auto no-scrollbar border-b border-light-sage px-1 bg-surface-container-low">
        <div className="flex items-center gap-6 whitespace-nowrap min-w-max">
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`h-[56px] flex items-center font-sans text-sm transition-all relative cursor-pointer min-h-[56px] px-1 ${
                  isActive 
                    ? 'font-bold text-primary' 
                    : 'font-normal text-primary-container hover:text-primary'
                }`}
              >
                <span>{tab.label}</span>
                {/* Active filter Deep Teal underline */}
                {isActive && (
                  <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-primary rounded-t-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feed List or Empty State */}
      {filteredItems.length === 0 ? (
        /* Requirement 6: Empty State */
        <div className="p-8 bg-surface-container-lowest rounded-3xl border border-outline-variant/20 text-center space-y-4 my-6">
          <div className="w-16 h-16 rounded-full bg-light-sage/20 border border-light-sage/40 flex items-center justify-center mx-auto text-primary">
            <FileText size={28} />
          </div>
          
          <div className="space-y-2 max-w-sm mx-auto">
            <h3 className="font-bold text-lg text-primary">No activity yet</h3>
            <p className="font-normal text-sm text-primary-container leading-relaxed">
              When you log care, chat with your nurse, or generate summaries, they'll appear here for the whole family to see.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToCareLog && onNavigateToCareLog()}
            className="h-[56px] min-h-[56px] px-6 bg-primary hover:bg-primary/90 text-white font-sans text-sm font-bold rounded-2xl shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
          >
            <Pill size={18} />
            <span>Log your first care entry</span>
          </button>
        </div>
      ) : (
        /* Requirement 3: Date Grouped Feed */
        <div className="space-y-6">
          {dateGroupedFeed.map((group) => (
            <div key={group.dateHeader} className="space-y-1">
              
              {/* Sticky Date Header: Poppins SemiBold 14px, Slate Teal #3F6E68 */}
              <div className="sticky top-0 z-10 bg-surface-container-low/95 backdrop-blur-xs py-2 px-2">
                <span className="font-semibold text-[14px] text-primary-container">
                  {group.dateHeader}
                </span>
              </div>

              {/* Feed Item Cards */}
              <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/20 shadow-2xs divide-y divide-light-sage">
                {group.items.map((item) => {
                  const timeFormatted = item.dateObj && !isNaN(item.dateObj.getTime())
                    ? item.dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : item.timestamp;

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      className="p-4 py-[16px] hover:bg-light-sage/10 md:hover:-translate-y-[3px] transition-all duration-200 cursor-pointer flex items-start gap-3.5 group"
                    >
                      {/* Left: 48px Avatar / Icon Circle */}
                      {renderAvatarCircle(item)}

                      {/* Right: Content Block */}
                      <div className="flex-1 space-y-1.5 text-left min-w-0">
                        
                        {/* Header line: Actor + action in Poppins SemiBold 16px, Deep Teal #2F4F4F */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="font-semibold text-[16px] text-primary truncate">
                              {item.actorName}
                            </span>
                            
                            {/* Role Badge if Nurse */}
                            {item.actorRole === 'nurse' && (
                              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider border border-primary/20">
                                Nurse
                              </span>
                            )}

                            <span className="font-semibold text-[16px] text-primary">
                              {item.actionText}
                            </span>
                          </div>

                          {/* Unread dot indicator */}
                          {item.isUnread && (
                            <span className="w-2.5 h-2.5 rounded-full bg-secondary shrink-0 ring-4 ring-[#E0B16E]/20" title="Unread message" />
                          )}
                        </div>

                        {/* Content preview in Poppins Regular 14px, Slate Teal #3F6E68 */}
                        <p className="font-normal text-[14px] text-primary-container leading-relaxed line-clamp-2">
                          {item.contentPreview}
                        </p>

                        {/* Footer: Timestamp & Badges */}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          
                          {/* Timestamp in Poppins Regular 13px, letter-spacing 0.02em, Slate Teal */}
                          <div className="flex items-center gap-1.5 text-primary-container">
                            <span className="p-1 rounded-md bg-surface-container border border-outline-variant/20">
                              {renderItemIcon(item)}
                            </span>
                            <span className="font-normal text-[13px] tracking-[0.02em]">
                              {timeFormatted}
                            </span>
                          </div>

                          {/* Badges: Verdict badge or Nurse Reviewed badge */}
                          <div className="flex items-center gap-2">
                            {item.nurseReviewed && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-monitor-moss/15 border border-monitor-moss/30 text-monitor-moss text-xs font-bold">
                                <CheckCircle2 size={12} />
                                <span>Nurse reviewed</span>
                              </span>
                            )}

                            {renderVerdictBadge(item.verdictColor, item.verdictLabel)}

                            <ChevronRight size={16} className="text-outline group-hover:text-primary transition-colors" />
                          </div>

                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          ))}
        </div>
      )}

      {/* Weekly Summary Detail Modal */}
      {selectedSummary && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface w-full max-w-lg rounded-3xl border border-outline-variant/30 shadow-2xl p-6 space-y-5 text-left animate-in zoom-in-95 duration-150">
            
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-light-sage/30 flex items-center justify-center text-primary">
                  <BarChart3 size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-primary">Weekly Care Summary</h3>
                  <p className="font-normal text-xs text-primary-container">Generated by CareConnect</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSummary(null)}
                className="text-outline hover:text-primary p-1 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Summary Highlights */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/20 text-center space-y-1">
                <span className="font-bold text-2xl text-primary">
                  {selectedSummary.entriesCount || 28}
                </span>
                <p className="font-normal text-xs text-primary-container">Care Entries Logged</p>
              </div>

              <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/20 text-center space-y-1">
                <span className="font-bold text-2xl text-monitor-moss">
                  {selectedSummary.nurseReviewsCount || 8}
                </span>
                <p className="font-normal text-xs text-primary-container">Nurse Reviews Completed</p>
              </div>
            </div>

            <div className="space-y-2 bg-surface-container-low p-4 rounded-2xl border border-light-sage/40">
              <h4 className="font-semibold text-sm text-primary flex items-center gap-1.5">
                <Sparkles size={16} className="text-secondary" />
                <span>Executive Care Overview</span>
              </h4>
              <p className="font-normal text-sm text-primary-container leading-relaxed">
                {selectedSummary.contentPreview}
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedSummary(null)}
                className="flex-1 h-12 bg-primary hover:bg-primary/90 text-white font-sans text-xs font-bold rounded-2xl cursor-pointer"
              >
                Close Summary
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
