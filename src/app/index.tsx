import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addMonths, differenceInDays, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { de } from 'date-fns/locale';
import { ResizeMode, Video } from 'expo-av';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Notifications from 'expo-notifications';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  ImageBackground,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

// --- CONFIG & CONSTANTS ---
const RELATIONSHIP_START = new Date(2025, 11, 6); // Dec 6, 2025
const PREFS_KEY = 'connected_prefs';
const NOTES_KEY = 'connected_notes';
const EVENTS_KEY = 'connected_events';
const GALLERY_KEY = 'connected_gallery';

const PASTEL_PINK = '#FFD1DC';
const PRIMARY_PINK = '#E91E63';

const CATEGORIES = [
  { name: 'Date', color: '#F48FB1' },
  { name: 'Treffen', color: '#81D4FA' },
  { name: 'Geburtstag', color: '#FFB74D' },
  { name: 'Feiertag', color: '#80CBC4' },
  { name: 'Jahrestag', color: '#E91E63' },
  { name: 'Arzt', color: '#B39DDB' },
  { name: 'Training', color: '#81C784' },
  { name: 'Urlaub', color: '#4DB6AC' },
  { name: 'Sonstiges', color: '#B0BEC5' },
];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// --- HELPERS ---
const getCategoryColor = (catName) => CATEGORIES.find(c => c.name === catName)?.color || '#B0BEC5';

// --- SCREENS ---

function HomeScreen({ onViewMilestones, latestFotm, quotes, onOpenSettings }) {
  const daysTogether = differenceInDays(new Date(), RELATIONSHIP_START);
  const randomQuote = useMemo(() => quotes.length > 0 ? quotes[Math.floor(Math.random() * quotes.length)] : null, [quotes]);

  return (
    <View style={styles.flex1}>
      <View style={styles.screenHeader}>
        <Text style={styles.screenHeaderTitle}>Home</Text>
        <TouchableOpacity onPress={onOpenSettings}><MaterialIcons name="settings" size={24} /></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.homeHeader}>
          <Text style={styles.title}>Eure gemeinsame Zeit</Text>
          <Text style={styles.subtitle}>Seit dem 06.12.2025</Text>
          <Text style={styles.counter}>{daysTogether} Tage</Text>
          <TouchableOpacity style={styles.button} onPress={onViewMilestones}>
            <Text style={styles.buttonText}>Meilensteine ansehen</Text>
          </TouchableOpacity>
        </View>

        {latestFotm && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Flower of the Month:</Text>
            <Image source={{ uri: latestFotm.uri }} style={styles.fotmImage} />
          </View>
        )}

        {randomQuote && (
          <View style={styles.quoteCard}>
            <Text style={styles.quoteLabel}>Zitat des Tages</Text>
            <Text style={styles.quoteText}>"{randomQuote.text}"</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function CalendarScreen({ events, onAddEvent, onDeleteEvent, onOpenSettings }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);

  const fixedEvents = [
    { date: format(new Date(currentDate.getFullYear(), 11, 6), 'yyyy-MM-dd'), title: 'Jahrestag', category: 'Jahrestag', isFixed: true },
    { date: format(new Date(currentDate.getFullYear(), 8, 11), 'yyyy-MM-dd'), title: 'Scarletts Geburtstag', category: 'Geburtstag', isFixed: true },
    { date: format(new Date(currentDate.getFullYear(), 3, 17), 'yyyy-MM-dd'), title: 'Jonas Geburtstag', category: 'Geburtstag', isFixed: true },
  ];

  const allEvents = [...events, ...fixedEvents];

  // Month Swipe Handler
  const currentDateRef = useRef(currentDate);

  useEffect(() => {
    currentDateRef.current = currentDate;
  }, [currentDate]);

  const calendarPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 80 &&
        Math.abs(gestureState.dy) < 30,

      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 80) {
          setCurrentDate(addMonths(currentDateRef.current, -1));
        } else if (gestureState.dx < -80) {
          setCurrentDate(addMonths(currentDateRef.current, 1));
        }
      },
    })
  ).current;

  const renderMonth = () => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return (
      <View style={styles.calendarGrid} {...calendarPanResponder.panHandlers}>
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => (
          <Text key={d} style={styles.dayHeader}>{d}</Text>
        ))}
        {days.map(day => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayEvents = allEvents.filter(e => e.date === dateStr);
          const isSelected = selectedDate && isSameDay(day, selectedDate);
          return (
            <TouchableOpacity 
              key={dateStr} 
              style={[styles.dayCell, isToday(day) && styles.todayCell, isSelected && styles.selectedCell]}
              onPress={() => setSelectedDate(day)}
            >
              <Text style={[styles.dayText, day.getMonth() !== currentDate.getMonth() && { color: '#ccc' }]}>
                {format(day, 'd')}
              </Text>
              <View style={styles.dotContainer}>
                {dayEvents.slice(0, 3).map((e, i) => (
                  <View key={i} style={[styles.dot, { backgroundColor: getCategoryColor(e.category) }]} />
                ))}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.flex1}>
      <View style={styles.screenHeader}>
        <Text style={styles.screenHeaderTitle}>Kalender</Text>
        <TouchableOpacity onPress={onOpenSettings}><MaterialIcons name="settings" size={24} /></TouchableOpacity>
      </View>
      <View style={styles.calendarControls}>
        <TouchableOpacity onPress={() => setCurrentDate(addMonths(currentDate, -1))}>
          <MaterialIcons name="keyboard-arrow-left" size={32} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.monthTitle}>{format(currentDate, 'MMMM yyyy', { locale: de })}</Text>
          <TouchableOpacity style={styles.todayBtn} onPress={() => setCurrentDate(new Date())}>
            <Text style={styles.todayBtnText}>Heute</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => setCurrentDate(addMonths(currentDate, 1))}>
          <MaterialIcons name="keyboard-arrow-right" size={32} />
        </TouchableOpacity>
      </View>
      
      {renderMonth()}

      {selectedDate && (
        <Modal transparent visible={!!selectedDate} animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.calendarModal}>
              <Text style={styles.modalTitle}>Termine am {format(selectedDate, 'dd.MM.')}</Text>
              <ScrollView>
                {allEvents.filter(e => e.date === format(selectedDate, 'yyyy-MM-dd')).map((e, i) => (
                  <View key={i} style={[styles.eventItem, { borderLeftColor: getCategoryColor(e.category) }]}>
                    <Text style={styles.eventTitle}>{e.time || 'Ganztägig'}: {e.title}</Text>
                    <Text style={[styles.eventCat, { color: getCategoryColor(e.category) }]}>{e.category}</Text>
                    {!e.isFixed && (
                      <TouchableOpacity onPress={() => onDeleteEvent(e.id)}>
                        <Text style={{ color: 'red' }}>Löschen</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
                <AddEventForm onAdd={(data) => {
                  onAddEvent({ ...data, date: format(selectedDate, 'yyyy-MM-dd') });
                  setSelectedDate(null);
                }} />
              </ScrollView>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedDate(null)}>
                <Text>Schließen</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

function AddEventForm({ onAdd }) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('12:00');
  const [cat, setCat] = useState('Date');
  return (
    <View style={styles.addForm}>
      <Text style={styles.bold}>Neuer Termin</Text>
      <TextInput placeholder="Titel" style={styles.input} value={title} onChangeText={setTitle} />
      <TextInput placeholder="Zeit" style={styles.input} value={time} onChangeText={setTime} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
        {CATEGORIES.map(c => (
          <TouchableOpacity 
            key={c.name} 
            style={[styles.chip, cat === c.name && { backgroundColor: c.color }]} 
            onPress={() => setCat(c.name)}
          >
            <Text style={{ color: cat === c.name ? 'white' : 'black' }}>{c.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <TouchableOpacity style={styles.button} onPress={() => onAdd({ title, time, category: cat, id: Date.now() })}>
        <Text style={styles.buttonText}>Hinzufügen</Text>
      </TouchableOpacity>
    </View>
  );
}

function NoteScreen({ notes, onAdd, onDelete, onOpenSettings }) {
  const [showQuotes, setShowQuotes] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteTitle, setNoteTitle] = useState('');

  const filtered = notes.filter(n => n.isQuote === showQuotes);

  return (
    <View style={styles.flex1}>
      <View style={styles.screenHeader}>
        <Text style={styles.screenHeaderTitle}>Notizen & Zitate</Text>
        <TouchableOpacity onPress={onOpenSettings}><MaterialIcons name="settings" size={24} /></TouchableOpacity>
      </View>
      <View style={styles.tabRow}>
        <TouchableOpacity style={[styles.tab, !showQuotes && styles.activeTab]} onPress={() => setShowQuotes(false)}>
          <Text>Notizen</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, showQuotes && styles.activeTab]} onPress={() => setShowQuotes(true)}>
          <Text>Zitate</Text>
        </TouchableOpacity>
      </View>
      <FlatList 
        data={filtered}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingHorizontal: 15 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.noteCard} onLongPress={() => Alert.alert('Löschen', 'Notiz löschen?', [
            { text: 'Abbrechen' }, { text: 'Löschen', onPress: () => onDelete(item.id) }
          ])}>
            {!item.isQuote && <Text style={styles.bold}>{item.title}</Text>}
            <Text>{item.text}</Text>
          </TouchableOpacity>
        )}
      />
      <TouchableOpacity style={styles.fab} onPress={() => setModalOpen(true)}>
        <MaterialIcons name="add" size={30} color="white" />
      </TouchableOpacity>

      <Modal visible={modalOpen} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.calendarModal}>
            <Text style={styles.bold}>{showQuotes ? 'Neues Zitat' : 'Neue Notiz'}</Text>
            {!showQuotes && <TextInput placeholder="Titel" style={styles.input} onChangeText={setNoteTitle} />}
            <TextInput placeholder="Text" style={[styles.input, { height: 100 }]} multiline onChangeText={setNoteText} />
            <View style={styles.rowBetween}>
              <TouchableOpacity style={styles.button} onPress={() => {
                onAdd({ title: noteTitle, text: noteText, isQuote: showQuotes });
                setModalOpen(false);
              }}>
                <Text style={styles.buttonText}>Speichern</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setModalOpen(false)}><Text>Abbrechen</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function GalleryScreen({ items, onAdd, onDelete, onOpenSettings }) {
  const [folder, setFolder] = useState('Alles');
  const [preview, setPreview] = useState(null);
  const folders = ['Alles', 'FotM'];

  const filtered = items.filter(i => folder === 'Alles' || i.folder === folder);

  return (
    <View style={styles.flex1}>
      <View style={styles.screenHeader}>
        <Text style={styles.screenHeaderTitle}>Galerie</Text>
        <TouchableOpacity onPress={onOpenSettings}><MaterialIcons name="settings" size={24} /></TouchableOpacity>
      </View>
      <View style={{ padding: 15 }}>
        <ScrollView horizontal style={{ maxHeight: 50, marginVertical: 10 }}>
          {folders.map(f => (
            <TouchableOpacity key={f} style={[styles.chip, folder === f && styles.activeTab]} onPress={() => setFolder(f)}>
              <Text>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity style={styles.button} onPress={() => onAdd(folder)}>
          <Text style={styles.buttonText}>Medien hinzufügen</Text>
        </TouchableOpacity>
      </View>
      <FlatList 
        data={filtered}
        numColumns={2}
        keyExtractor={item => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.galleryItem} onPress={() => setPreview(item)}>
            {item.type === 'video' ? (
              <View style={styles.videoPlaceholder}><MaterialIcons name="play-circle-filled" size={40} color="white" /></View>
            ) : (
              <Image source={{ uri: item.uri }} style={styles.full} />
            )}
          </TouchableOpacity>
        )}
      />
      {preview && (
        <Modal visible={!!preview} transparent>
          <View style={styles.fullBlack}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setPreview(null)}><MaterialIcons name="close" size={30} color="white" /></TouchableOpacity>
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity onPress={async () => {
                  await MediaLibrary.saveToLibraryAsync(preview.uri);
                  Alert.alert('Gespeichert');
                }} style={{ marginRight: 20 }}><MaterialIcons name="file-download" size={30} color="white" /></TouchableOpacity>
                <TouchableOpacity onPress={() => { onDelete(preview.id); setPreview(null); }}><MaterialIcons name="delete" size={30} color="white" /></TouchableOpacity>
              </View>
            </View>
            {preview.type === 'video' ? (
              <Video source={{ uri: preview.uri }} useNativeControls resizeMode={ResizeMode.CONTAIN} style={styles.full} isLooping />
            ) : (
              <Image source={{ uri: preview.uri }} style={styles.full} resizeMode="contain" />
            )}
          </View>
        </Modal>
      )}
    </View>
  );
}

// --- MAIN APP COMPONENT ---

export default function App() {
  const [bgType, setBgType] = useState('Standard');
  const [customBg, setCustomBg] = useState(null);
  const [notifications, setNotifications] = useState(true);
  const [notes, setNotes] = useState([]);
  const [events, setEvents] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [showMilestones, setShowMilestones] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Global Navigation State
  const pages = ["Kalender", "Start", "Notizen", "Galerie"];
  const [currentPage, setCurrentPage] = useState('Start');
  const currentPageRef = useRef(currentPage);

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    loadData();
    requestPermissions();
  }, []);

  const loadData = async () => {
    try {
      const prefs = await AsyncStorage.getItem(PREFS_KEY);
      if (prefs) {
        const p = JSON.parse(prefs);
        setBgType(p.bgType || 'Standard');
        setCustomBg(p.customBg || null);
        setNotifications(p.notifications ?? true);
      }
      const savedNotes = await AsyncStorage.getItem(NOTES_KEY);
      if (savedNotes) setNotes(JSON.parse(savedNotes));
      const savedEvents = await AsyncStorage.getItem(EVENTS_KEY);
      if (savedEvents) setEvents(JSON.parse(savedEvents));
      const savedGallery = await AsyncStorage.getItem(GALLERY_KEY);
      if (savedGallery) setGallery(JSON.parse(savedGallery));
    } catch (e) {
      console.log('Error loading data', e);
    }
  };

  const saveData = async (key, val) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.log('Error saving data', e);
    }
  };

  const requestPermissions = async () => {
    if (Device.isDevice) {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') Alert.alert('Fehler', 'Benachrichtigungen sind deaktiviert.');
    }
    try { await MediaLibrary.requestPermissionsAsync(); } catch (e) {}
  };

  const scheduleTask = async (enabled) => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (enabled) {
      const days = differenceInDays(new Date(), RELATIONSHIP_START);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "💕 Unsere gemeinsame Zeit",
          body: `Heute sind wir bereits ${days} Tage zusammen! ❤️`,
        },
        trigger: { hour: 10, minute: 0, repeats: true },
      });
    }
  };

  const handleAddNote = (note) => {
    const newNotes = [...notes, { ...note, id: Date.now() }];
    setNotes(newNotes);
    saveData(NOTES_KEY, newNotes);
  };

  const handleDeleteNote = (id) => {
    const newNotes = notes.filter(n => n.id !== id);
    setNotes(newNotes);
    saveData(NOTES_KEY, newNotes);
  };

  const handleAddGallery = async (folder) => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (!result.canceled) {
      const newItems = result.assets.map(a => ({
        id: Date.now() + Math.random(),
        uri: a.uri,
        type: a.type || 'image',
        folder,
        timestamp: Date.now()
      }));
      const updated = [...gallery, ...newItems];
      setGallery(updated);
      saveData(GALLERY_KEY, updated);
    }
  };

  const getBgSource = () => {
    if (bgType === 'Blocks') return require('./assets/blocks.png');
    if (bgType === 'Kitty') return require('./assets/kitty.png');
    if (bgType === 'Eigene' && customBg) return { uri: customBg };
    return null;
  };

  const handleScreenSwipe = (direction) => {
    const currentIndex = pages.indexOf(currentPageRef.current);
    const nextIndex =
      direction === 'left' ? currentIndex + 1 : currentIndex - 1;

    if (nextIndex >= 0 && nextIndex < pages.length) {
      setCurrentPage(pages[nextIndex]);
    }
  };

  const screenPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        currentPageRef.current !== 'Kalender' &&
        Math.abs(gestureState.dx) > 80 &&
        Math.abs(gestureState.dy) < 30,

      onPanResponderRelease: (_, gestureState) => {
        if (currentPageRef.current === 'Kalender') return;
        if (gestureState.dx > 80) {
          handleScreenSwipe('right');
        } else if (gestureState.dx < -80) {
          handleScreenSwipe('left');
        }
      },
    })
  ).current;

  const renderCurrentScreen = () => {
    switch (currentPage) {
      case 'Kalender':
        return <CalendarScreen 
          events={events} 
          onAddEvent={(e) => { const n = [...events, e]; setEvents(n); saveData(EVENTS_KEY, n); }} 
          onDeleteEvent={(id) => { const n = events.filter(e => e.id !== id); setEvents(n); saveData(EVENTS_KEY, n); }}
          onOpenSettings={() => setShowSettings(true)}
        />;
      case 'Start':
        return <HomeScreen 
          onViewMilestones={() => setShowMilestones(true)} 
          latestFotm={gallery.filter(i => i.folder === 'FotM').sort((a,b) => b.timestamp - a.timestamp)[0]}
          quotes={notes.filter(n => n.isQuote)}
          onOpenSettings={() => setShowSettings(true)}
        />;
      case 'Notizen':
        return <NoteScreen notes={notes} onAdd={handleAddNote} onDelete={handleDeleteNote} onOpenSettings={() => setShowSettings(true)} />;
      case 'Galerie':
        return <GalleryScreen items={gallery} onAdd={handleAddGallery} onDelete={(id) => {
           const n = gallery.filter(i => i.id !== id); setGallery(n); saveData(GALLERY_KEY, n);
        }} onOpenSettings={() => setShowSettings(true)} />;
      default:
        return null;
    }
  };

  return (
    <View style={styles.mainContainer} {...(currentPage !== 'Kalender' ? screenPanResponder.panHandlers : {})}>
      <ImageBackground source={getBgSource()} style={styles.fullBg} resizeMode="cover">
        <View style={styles.contentWrapper}>
          {renderCurrentScreen()}
        </View>

        {/* Bottom Tab Bar */}
        <View style={styles.bottomBar}>
          {pages.map((p) => (
            <TouchableOpacity key={p} style={styles.tabItem} onPress={() => setCurrentPage(p)}>
              <MaterialIcons 
                name={p === 'Kalender' ? 'date-range' : p === 'Start' ? 'home' : p === 'Notizen' ? 'edit' : 'collections'} 
                size={24} 
                color={currentPage === p ? PRIMARY_PINK : 'gray'} 
              />
              <Text style={[styles.tabText, { color: currentPage === p ? PRIMARY_PINK : 'gray' }]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ImageBackground>

      {/* Settings Modal */}
      <Modal visible={showSettings} animationType="slide">
        <View style={styles.settingsPage}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowSettings(false)}><MaterialIcons name="arrow-back" size={24} /></TouchableOpacity>
            <Text style={styles.modalTitle}>Einstellungen</Text>
            <View style={{width: 24}} /> 
          </View>
          
          <ScrollView>
            <Text style={styles.bold}>Hintergrund</Text>
            {['Standard', 'Kitty', 'Blocks'].map(opt => (
              <TouchableOpacity key={opt} style={[styles.settingOpt, bgType === opt && styles.activeOpt]} onPress={() => {
                setBgType(opt);
                saveData(PREFS_KEY, { bgType: opt, customBg, notifications });
              }}>
                <Text>{opt}</Text>
              </TouchableOpacity>
            ))}
            
            <TouchableOpacity style={styles.button} onPress={async () => {
              let res = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
              if (!res.canceled) {
                setCustomBg(res.assets[0].uri);
                setBgType('Eigene');
                saveData(PREFS_KEY, { bgType: 'Eigene', customBg: res.assets[0].uri, notifications });
              }
            }}>
              <Text style={styles.buttonText}>Eigenes Bild wählen</Text>
            </TouchableOpacity>

            <View style={[styles.rowBetween, { marginTop: 30, borderTopWidth: 1, borderColor: '#eee', paddingTop: 15 }]}>
              <View>
                <Text style={styles.bold}>Benachrichtigungen</Text>
                <Text style={{fontSize: 12, color: 'gray'}}>Tägliche Erinnerung um 10:00 Uhr</Text>
              </View>
              <Switch value={notifications} onValueChange={(v) => {
                setNotifications(v);
                scheduleTask(v);
                saveData(PREFS_KEY, { bgType, customBg, notifications: v });
              }} />
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Milestones Modal */}
      <Modal visible={showMilestones} animationType="slide">
        <View style={styles.container}>
          <View style={[styles.modalHeader, { backgroundColor: PASTEL_PINK, paddingTop: 50, paddingBottom: 15 }]}>
            <TouchableOpacity onPress={() => setShowMilestones(false)}><MaterialIcons name="arrow-back" size={24} /></TouchableOpacity>
            <Text style={styles.modalTitle}>Meilensteine</Text>
            <View style={{width: 24}} />
          </View>
          <FlatList 
            data={[1, 3, 6, 9, 12, 18, 24, 30, 36, 42, 48, 54, 60]} 
            keyExtractor={item => item.toString()}
            contentContainerStyle={{ padding: 15 }}
            renderItem={({ item }) => {
              const target = addMonths(RELATIONSHIP_START, item);
              const diff = differenceInDays(target, new Date());
              return (
                <View style={[styles.milestoneCard, diff <= 0 && { backgroundColor: PASTEL_PINK }]}>
                  <Text style={styles.bold}>{item >= 12 ? `${item/12} Jahr(e)` : `${item} Monate`}</Text>
                  <Text>{format(target, 'dd. MMMM yyyy', { locale: de })}</Text>
                  <Text style={{ fontSize: 12, color: 'gray' }}>
                    {diff > 0 ? `in ${diff} Tagen` : diff < 0 ? `vor ${Math.abs(diff)} Tagen` : 'Heute!'}
                  </Text>
                </View>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: 'white' },
  flex1: { flex: 1 },
  fullBg: { flex: 1 },
  contentWrapper: { flex: 1 },
  container: { flex: 1 },
  scrollContainer: { padding: 20, alignItems: 'center' },
  full: { width: '100%', height: '100%' },
  fullBlack: { flex: 1, backgroundColor: 'black' },
  bold: { fontWeight: 'bold', fontSize: 18, marginBottom: 5 },
  title: { fontSize: 24, fontWeight: 'bold' },
  subtitle: { fontSize: 16, color: 'gray' },
  counter: { fontSize: 48, fontWeight: 'bold', color: PRIMARY_PINK, marginVertical: 20 },
  button: { backgroundColor: PRIMARY_PINK, padding: 12, borderRadius: 10, alignItems: 'center', marginVertical: 5 },
  buttonText: { color: 'white', fontWeight: 'bold' },
  card: { width: '100%', backgroundColor: PASTEL_PINK, borderRadius: 15, padding: 15, marginVertical: 10 },
  cardTitle: { fontWeight: 'bold', color: PRIMARY_PINK, marginBottom: 10 },
  fotmImage: { width: '100%', height: 200, borderRadius: 10 },
  quoteCard: { width: '100%', backgroundColor: PASTEL_PINK, borderRadius: 15, padding: 20, alignItems: 'center' },
  quoteLabel: { color: PRIMARY_PINK, fontWeight: 'bold', marginBottom: 5 },
  quoteText: { fontStyle: 'italic', fontSize: 18, textAlign: 'center' },
  calendarControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, backgroundColor: 'rgba(255,255,255,0.5)' },
  monthTitle: { fontSize: 20, fontWeight: 'bold' },
  todayBtn: { borderWidth: 1, borderColor: PRIMARY_PINK, paddingHorizontal: 10, borderRadius: 5, marginTop: 5 },
  todayBtnText: { color: PRIMARY_PINK, fontSize: 12 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, padding: 10, backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 20, marginHorizontal: 10 },
  dayHeader: { width: '14.28%', textAlign: 'center', fontWeight: 'bold', paddingBottom: 5 },
  dayCell: { width: '14.28%', aspectRatio: 1, borderBottomWidth: 0.5, borderColor: '#eee', alignItems: 'center', justifyContent: 'center' },
  todayCell: { backgroundColor: '#FFF0F5', borderRadius: 5, borderWidth: 1, borderColor: PRIMARY_PINK },
  selectedCell: { backgroundColor: PASTEL_PINK },
  dayText: { fontSize: 14 },
  dotContainer: { flexDirection: 'row', marginTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2, marginHorizontal: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  calendarModal: { backgroundColor: 'white', borderRadius: 20, padding: 20, maxHeight: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  eventItem: { padding: 10, borderLeftWidth: 4, marginVertical: 5, backgroundColor: '#f9f9f9' },
  eventTitle: { fontWeight: 'bold' },
  eventCat: { fontSize: 12 },
  closeBtn: { alignSelf: 'center', marginTop: 20 },
  addForm: { marginTop: 20, borderTopWidth: 1, borderColor: '#eee', paddingTop: 10 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginVertical: 5 },
  chip: { paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#ccc', marginRight: 8, height: 35, backgroundColor: 'white' },
  tabRow: { flexDirection: 'row', padding: 15 },
  tab: { flex: 1, padding: 10, alignItems: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
  activeTab: { borderColor: PRIMARY_PINK, backgroundColor: PASTEL_PINK },
  noteCard: { backgroundColor: 'rgba(255,255,255,0.9)', padding: 15, borderRadius: 10, marginVertical: 5, elevation: 2 },
  fab: { position: 'absolute', bottom: 90, right: 20, backgroundColor: PRIMARY_PINK, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', elevation: 5 },
  galleryItem: { width: '48%', aspectRatio: 1, margin: '1%', borderRadius: 10, overflow: 'hidden' },
  videoPlaceholder: { flex: 1, backgroundColor: '#444', justifyContent: 'center', alignItems: 'center' },
  settingsPage: { flex: 1, padding: 20, paddingTop: 50, backgroundColor: 'white' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, justifyContent: 'space-between' },
  settingOpt: { padding: 15, borderRadius: 10, borderWidth: 1, borderColor: '#ccc', marginVertical: 5, backgroundColor: 'white' },
  activeOpt: { borderColor: PRIMARY_PINK, backgroundColor: PASTEL_PINK },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 15 },
  milestoneCard: { padding: 15, borderRadius: 10, backgroundColor: '#f0f0f0', marginVertical: 5 },
  screenHeader: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, backgroundColor: PASTEL_PINK, paddingTop: 10 },
  screenHeaderTitle: { fontWeight: 'bold', fontSize: 20 },
  bottomBar: { height: 80, flexDirection: 'row', backgroundColor: 'white', borderTopWidth: 1, borderColor: '#eee', paddingBottom: 20 },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 10, marginTop: 4 },
  homeHeader: { alignItems: 'center', marginBottom: 20 }
});
