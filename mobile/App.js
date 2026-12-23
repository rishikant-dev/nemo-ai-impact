import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  askNemoCopilot,
  getDefaultApiUrl,
  loadProfile,
  loadReports,
  submitReport,
  toggleReportStep,
  verifyReport,
} from './src/api';

const CATEGORIES = ['All', 'Safety', 'Clean Water', 'Education', 'Environment'];
const CREATE_CATEGORIES = ['Safety', 'Clean Water', 'Education', 'Environment'];

export default function App() {
  const [tab, setTab] = useState('feed');
  const [apiBase, setApiBase] = useState(getDefaultApiUrl());
  const [mode, setMode] = useState('online');
  const [loading, setLoading] = useState(true);

  const [user, setUser] = useState({
    name: 'Rishikant Chaturvedi',
    email: 'rishikantorg99@gmail.com',
    city: 'Mathura, India',
    impact_points: 180,
  });
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, resolved: 0, active: 0, verifications: 0 });
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReport, setActiveReport] = useState(null);

  // Report + AI form state
  const [formTitle, setFormTitle] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formCategory, setFormCategory] = useState('Clean Water');
  const [formDesc, setFormDesc] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Copilot Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'm1',
      sender: 'ai',
      text: 'Hi! I am NemoAI Copilot. Ask me how to plan a Clean Water check, mobilize campus volunteers, or structure a civic drive.',
    },
  ]);

  const refreshData = useCallback(
    async (cat = selectedCategory, q = searchQuery) => {
      setLoading(true);
      const [repRes, profRes] = await Promise.all([
        loadReports(apiBase, cat, q),
        loadProfile(apiBase),
      ]);
      setReports(repRes.reports || []);
      setStats(repRes.stats || { total: 0, resolved: 0, active: 0, verifications: 0 });
      setMode(repRes.mode);
      if (profRes.user) setUser(profRes.user);
      setLoading(false);
    },
    [apiBase, selectedCategory, searchQuery]
  );

  useEffect(() => {
    refreshData(selectedCategory, searchQuery);
  }, [selectedCategory]);

  const handleCreateReport = async () => {
    setFormError('');
    if (formTitle.trim().length < 4 || formLocation.trim().length < 2 || formDesc.trim().length < 8) {
      setFormError('Please enter title (4+ chars), location, and description (8+ chars).');
      return;
    }
    setSubmitting(true);
    const res = await submitReport(apiBase, {
      title: formTitle.trim(),
      category: formCategory,
      location: formLocation.trim(),
      description: formDesc.trim(),
      author_name: user.name,
    });
    setSubmitting(false);
    setFormTitle('');
    setFormLocation('');
    setFormDesc('');
    setSelectedCategory('All');
    await refreshData('All', '');
    setTab('feed');
    setActiveReport(res.report);
  };

  const handleToggleStep = async (reportId, stepId) => {
    const res = await toggleReportStep(apiBase, reportId, stepId);
    if (res.report) {
      setActiveReport(res.report);
      setReports((prev) => prev.map((r) => (r.id === reportId ? res.report : r)));
      const prof = await loadProfile(apiBase);
      if (prof.user) setUser(prof.user);
    }
  };

  const handleVerify = async (reportId) => {
    const res = await verifyReport(apiBase, reportId);
    if (res.report) {
      setReports((prev) => prev.map((r) => (r.id === reportId ? res.report : r)));
      if (activeReport?.id === reportId) setActiveReport(res.report);
      const prof = await loadProfile(apiBase);
      if (prof.user) setUser(prof.user);
    }
  };

  const handleSendChat = async (customText) => {
    const text = (customText || chatInput).trim();
    if (!text || chatBusy) return;
    setChatInput('');
    const userMsg = { id: `u-${Date.now()}`, sender: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setChatBusy(true);
    const res = await askNemoCopilot(apiBase, text);
    setChatBusy(false);
    setMessages((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, sender: 'ai', text: res.reply },
    ]);
  };

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.phoneShell}>
        {/* App Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandSub}>HUMANITY FOUNDERS · NEMO AI</Text>
            <Text style={styles.brandTitle}>NemoAI Impact</Text>
          </View>
          <View style={styles.headerRight}>
            <View
              style={[
                styles.statusBadge,
                mode === 'online' ? styles.statusOnline : styles.statusOffline,
              ]}
            >
              <Text style={styles.statusText}>
                {mode === 'online' ? 'SQLite Live' : 'Local Sync'}
              </Text>
            </View>
            <View style={styles.pointsPill}>
              <Text style={styles.pointsText}>{user.impact_points} pts</Text>
            </View>
          </View>
        </View>

        {/* Main Screen Body */}
        {tab === 'feed' && (
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats.active}</Text>
                <Text style={styles.statLabel}>Active</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#34d399' }]}>{stats.resolved}</Text>
                <Text style={styles.statLabel}>Resolved</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#a78bfa' }]}>{stats.verifications}</Text>
                <Text style={styles.statLabel}>Verified</Text>
              </View>
            </View>

            {/* Search Input */}
            <View style={styles.searchRow}>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={() => refreshData(selectedCategory, searchQuery)}
                placeholder="Search civic issues, location..."
                placeholderTextColor="#64748b"
                style={styles.searchInput}
              />
              <TouchableOpacity
                onPress={() => refreshData(selectedCategory, searchQuery)}
                style={styles.searchBtn}
              >
                <Text style={styles.searchBtnText}>Go</Text>
              </TouchableOpacity>
            </View>

            {/* Category Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {loading ? (
              <ActivityIndicator size="large" color="#a78bfa" style={{ marginTop: 32 }} />
            ) : reports.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No initiatives matched</Text>
                <Text style={styles.emptySub}>Try another filter or log a new AI Action Plan.</Text>
              </View>
            ) : (
              reports.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setActiveReport(item)}
                  activeOpacity={0.85}
                  style={styles.card}
                >
                  <View style={styles.cardTop}>
                    <Text style={styles.catBadge}>{item.category}</Text>
                    <View
                      style={[
                        styles.prioBadge,
                        item.status === 'resolved'
                          ? styles.prioResolved
                          : item.priority === 'High'
                          ? styles.prioHigh
                          : styles.prioMed,
                      ]}
                    >
                      <Text style={styles.prioText}>
                        {item.status === 'resolved' ? 'Resolved' : `${item.priority} Priority`}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardLocation}>📍 {item.location} · {item.volunteers_needed} volunteers</Text>
                  <Text style={styles.cardSummary} numberOfLines={2}>
                    {item.ai_summary}
                  </Text>

                  <View style={styles.progressWrap}>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${item.progress}%` }]} />
                    </View>
                    <Text style={styles.progressPct}>{item.progress}%</Text>
                  </View>

                  <View style={styles.cardFooter}>
                    <Text style={styles.metaSmall}>By {item.author_name}</Text>
                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        onPress={() => handleVerify(item.id)}
                        style={styles.verifyBtn}
                      >
                        <Text style={styles.verifyBtnText}>Verify ({item.verifications})</Text>
                      </TouchableOpacity>
                      <View style={styles.openPlanBtn}>
                        <Text style={styles.openPlanText}>Plan →</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        )}

        {tab === 'report' && (
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            <Text style={styles.sectionHeading}>Log Issue + AI Action Plan</Text>
            <Text style={styles.sectionSub}>
              Describe a community challenge and NemoAI automatically builds a 3-step execution checklist saved to SQLite.
            </Text>

            <Text style={styles.fieldLabel}>Initiative Title</Text>
            <TextInput
              value={formTitle}
              onChangeText={setFormTitle}
              placeholder="e.g. Solar Lamp Fix Near Bus Stop"
              placeholderTextColor="#64748b"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Category</Text>
            <View style={styles.wrapRow}>
              {CREATE_CATEGORIES.map((cat) => {
                const active = formCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setFormCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Location</Text>
            <TextInput
              value={formLocation}
              onChangeText={setFormLocation}
              placeholder="e.g. Farah Road, Mathura"
              placeholderTextColor="#64748b"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Situation Details</Text>
            <TextInput
              value={formDesc}
              onChangeText={setFormDesc}
              placeholder="Describe urgency, impact on residents/students, and needed support..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={4}
              style={[styles.input, styles.textArea]}
            />

            {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

            <TouchableOpacity
              onPress={handleCreateReport}
              disabled={submitting}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Generating AI Plan...' : 'Generate AI Action Plan (+25 pts)'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {tab === 'copilot' && (
          <View style={styles.chatContainer}>
            <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
              <Text style={styles.sectionHeading}>NemoAI Copilot</Text>
              <View style={styles.wrapRow}>
                {[
                  'Clean water check plan',
                  'Mobilize 5 volunteers',
                  'Campus safety checklist',
                ].map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    onPress={() => handleSendChat(prompt)}
                    style={styles.promptChip}
                  >
                    <Text style={styles.promptChipText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ marginTop: 14, gap: 10 }}>
                {messages.map((m) => (
                  <View
                    key={m.id}
                    style={[styles.bubble, m.sender === 'user' ? styles.bubbleUser : styles.bubbleAi]}
                  >
                    <Text style={styles.bubbleText}>{m.text}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            <View style={styles.chatBar}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Ask NemoAI for an action plan..."
                placeholderTextColor="#64748b"
                style={styles.chatInput}
              />
              <TouchableOpacity
                onPress={() => handleSendChat()}
                disabled={chatBusy}
                style={styles.chatSend}
              >
                <Text style={styles.chatSendText}>{chatBusy ? '...' : 'Ask'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === 'profile' && (
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            <View style={styles.profileCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>RC</Text>
              </View>
              <Text style={styles.profileName}>{user.name}</Text>
              <Text style={styles.profileMeta}>{user.email}</Text>
              <Text style={styles.profileMeta}>{user.city}</Text>
              <View style={styles.profileBadge}>
                <Text style={styles.profileBadgeText}>Impact Score: {user.impact_points} pts</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Architecture &amp; Stack</Text>
              <Text style={styles.cardSummary}>
                React Native (Expo SDK 58) · Node.js + Express REST API · Built-in SQLite (`node:sqlite`) · OpenAI GPT-4o mini Action Planner
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Backend API Endpoint</Text>
              <TextInput
                value={apiBase}
                onChangeText={setApiBase}
                placeholder="http://127.0.0.1:5055"
                placeholderTextColor="#64748b"
                style={styles.input}
              />
              <TouchableOpacity
                onPress={() => refreshData(selectedCategory, searchQuery)}
                style={[styles.primaryBtn, { marginTop: 10 }]}
              >
                <Text style={styles.primaryBtnText}>Reconnect &amp; Sync SQLite</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {/* Bottom Mobile Tab Navigation */}
        <View style={styles.tabBar}>
          {[
            { id: 'feed', label: 'Feed' },
            { id: 'report', label: 'Report + AI' },
            { id: 'copilot', label: 'Nemo AI' },
            { id: 'profile', label: 'Profile' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Action Plan Checklist Modal */}
        <Modal visible={Boolean(activeReport)} animationType="slide" transparent>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              {activeReport && (
                <ScrollView>
                  <View style={styles.cardTop}>
                    <Text style={styles.catBadge}>{activeReport.category}</Text>
                    <TouchableOpacity onPress={() => setActiveReport(null)}>
                      <Text style={styles.closeModal}>Close ✕</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.modalTitle}>{activeReport.title}</Text>
                  <Text style={styles.cardLocation}>📍 {activeReport.location}</Text>
                  <Text style={styles.modalDesc}>{activeReport.description}</Text>

                  <View style={styles.aiBox}>
                    <Text style={styles.aiBoxLabel}>NEMO AI ACTION SUMMARY</Text>
                    <Text style={styles.aiBoxText}>{activeReport.ai_summary}</Text>
                  </View>

                  <Text style={styles.fieldLabel}>
                    Tap Steps to Complete ({activeReport.progress}% Done)
                  </Text>
                  <View style={{ gap: 8, marginTop: 6 }}>
                    {activeReport.steps.map((step) => (
                      <TouchableOpacity
                        key={step.id}
                        onPress={() => handleToggleStep(activeReport.id, step.id)}
                        style={[styles.stepRow, step.completed && styles.stepRowDone]}
                      >
                        <Text style={styles.stepCheck}>{step.completed ? '☑' : '☐'}</Text>
                        <Text
                          style={[styles.stepLabel, step.completed && styles.stepLabelDone]}
                        >
                          {step.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <TouchableOpacity
                    onPress={() => handleVerify(activeReport.id)}
                    style={[styles.primaryBtn, { marginTop: 18 }]}
                  >
                    <Text style={styles.primaryBtnText}>
                      Verify Community Impact ({activeReport.verifications})
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#020617',
    alignItems: 'center',
  },
  phoneShell: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 440 : '100%',
    backgroundColor: '#0f172a',
    borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
    borderRightWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: '#1e293b',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#0b1120',
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#a78bfa',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f8fafc',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusOnline: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  statusOffline: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  pointsPill: {
    backgroundColor: '#312e81',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pointsText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#e0e7ff',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    paddingBottom: 28,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#38bdf8',
  },
  statLabel: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#f8fafc',
    borderWidth: 1,
    borderColor: '#334155',
  },
  searchBtn: {
    backgroundColor: '#7c3aed',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: {
    backgroundColor: '#7c3aed',
    borderColor: '#a78bfa',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  catBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38bdf8',
    textTransform: 'uppercase',
  },
  prioBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  prioHigh: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  prioMed: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
  },
  prioResolved: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  prioText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f8fafc',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  cardLocation: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
  },
  cardSummary: {
    fontSize: 13,
    color: '#cbd5e1',
    marginTop: 6,
    lineHeight: 19,
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#0f172a',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10b981',
  },
  progressPct: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34d399',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  metaSmall: {
    fontSize: 11,
    color: '#94a3b8',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  verifyBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#475569',
  },
  verifyBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e2e8f0',
  },
  openPlanBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  openPlanText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f8fafc',
  },
  sectionSub: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 19,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#cbd5e1',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#f8fafc',
    borderWidth: 1,
    borderColor: '#334155',
  },
  textArea: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#f87171',
    fontSize: 12,
    marginTop: 8,
  },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: '#7c3aed',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  chatContainer: {
    flex: 1,
  },
  promptChip: {
    backgroundColor: '#1e1b4b',
    borderWidth: 1,
    borderColor: '#4338ca',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  promptChipText: {
    color: '#c7d2fe',
    fontSize: 12,
    fontWeight: '600',
  },
  bubble: {
    padding: 12,
    borderRadius: 12,
    maxWidth: '88%',
  },
  bubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: '#4c1d95',
  },
  bubbleAi: {
    alignSelf: 'flex-start',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  bubbleText: {
    color: '#f8fafc',
    fontSize: 13,
    lineHeight: 19,
  },
  chatBar: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    backgroundColor: '#0b1120',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#f8fafc',
  },
  chatSend: {
    backgroundColor: '#7c3aed',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  chatSendText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  profileCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  profileName: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
  },
  profileMeta: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 2,
  },
  profileBadge: {
    marginTop: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  profileBadgeText: {
    color: '#34d399',
    fontWeight: '700',
    fontSize: 12,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    backgroundColor: '#0b1120',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
  },
  tabBtnActive: {
    backgroundColor: '#1e1b4b',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tabLabelActive: {
    color: '#c4b5fd',
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: '88%',
    borderTopWidth: 1,
    borderColor: '#334155',
  },
  closeModal: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '700',
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#f8fafc',
  },
  modalDesc: {
    fontSize: 13,
    color: '#cbd5e1',
    marginTop: 8,
    lineHeight: 20,
  },
  aiBox: {
    marginTop: 12,
    backgroundColor: '#1e1b4b',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#4338ca',
  },
  aiBoxLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#a5b4fc',
  },
  aiBoxText: {
    fontSize: 13,
    color: '#e0e7ff',
    marginTop: 4,
    lineHeight: 19,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1e293b',
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  stepRowDone: {
    borderColor: '#10b981',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  stepCheck: {
    fontSize: 16,
    color: '#34d399',
  },
  stepLabel: {
    flex: 1,
    fontSize: 13,
    color: '#f8fafc',
  },
  stepLabelDone: {
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  emptyCard: {
    padding: 28,
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 14,
  },
  emptyTitle: {
    color: '#f8fafc',
    fontWeight: '700',
    fontSize: 15,
  },
  emptySub: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
});
