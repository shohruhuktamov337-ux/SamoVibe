import type {
  ActivityActionType,
  AppLanguage,
  CameraViewId,
  CosmicPaletteId,
} from '../types/universe';

export interface LanguageOption {
  code: AppLanguage;
  nativeName: string;
  shortLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'uz', nativeName: "O'zbekcha", shortLabel: 'UZ' },
  { code: 'ru', nativeName: 'Русский', shortLabel: 'RU' },
  { code: 'en', nativeName: 'English', shortLabel: 'EN' },
];

export interface TranslationDictionary {
  // Top bar & Search
  searchButton: string;
  searchOpenAria: string;
  searchPlaceholder: string;
  searchInputAria: string;
  searchClearAria: string;
  searchSubmitAria: string;
  searchCollapseAria: string;
  searchCollapseTitle: string;
  searchResultsTitle: string;
  recommendedSongsTitle: string;
  close: string;
  searchingSongs: string;
  searchNoResults: string;
  searchError: string;
  fullTrackBadge: string;
  previewBadge: string;
  fullscreenEnter: string;
  fullscreenExit: string;

  // Player & Controls
  playerAriaLabel: string;
  openPlayer: string;
  playerLabel: string;
  hidePlayer: string;
  liveMicTitle: string;
  liveMicSubtitle: string;
  noTrackSelected: string;
  noTrackSubtitle: string;
  personalAudioFile: string;
  externalLinkArtist: string;
  unknownSong: string;
  unknownArtist: string;
  favoriteSave: string;
  favoriteRemove: string;
  seekAria: string;
  shuffleAria: string;
  prevTrackAria: string;
  nextTrackAria: string;
  playAria: string;
  pauseAria: string;
  repeatAria: string;
  uploadFileTitle: string;
  uploadFileAria: string;
  downloadTrackTitle: string;
  downloadTrackAria: string;
  micTitle: string;
  micAria: string;
  muteAria: string;
  unmuteAria: string;
  lyricsTitle: string;
  lyricsAria: string;
  playlistTitle: string;
  playlistAria: string;
  volumeLabel: string;
  volumeAria: string;
  autoMoodLabel: string;
  autoMoodTitle: string;
  aligningLyrics: string;
  lyricSyncEarlier: string;
  lyricSyncLater: string;
  lyricSyncReset: string;

  // Queue / Favorites / File / URL drawer
  queueTab: string;
  favoritesTab: string;
  fileButton: string;
  linkButton: string;
  urlPlaceholder: string;
  urlTitlePlaceholder: string;
  addButton: string;
  queueEmpty: string;
  favoritesEmpty: string;
  removeTrackSuffix: string;

  // Camera Views & Planets & Palettes
  cameraViewsAria: string;
  palettesAria: string;
  paletteColorSuffix: string;
  nextPlanet: string;
  nextPlanetHint: string;
  cameraViews: Record<CameraViewId, string>;
  palettes: Record<CosmicPaletteId, string>;
  planetNames: string[];

  // Profile & Language Onboarding
  profileButton: string;
  profileSignInButton: string;
  profileSetupTitle: string;
  profileSetupSubtitle: string;
  profileTitle: string;
  profileGuestSubtitle: string;
  profileCloudSynced: string;
  profileLanguageLabel: string;
  profileNameLabel: string;
  profileNamePlaceholder: string;
  profileAccentLabel: string;
  profileFavoritesCount: string;
  profileSaveAndContinue: string;
  profileSaveChanges: string;
  profileSaving: string;
  profileSaved: string;
  profileSignInGoogle: string;
  profileSigningIn: string;
  profileSignOut: string;
  profileContinueGuest: string;
  profileGoogleNote: string;
  profileOrDivider: string;
  profileLocalTitle: string;
  profileLocalSavedHint: string;
  profileLocalCreateButton: string;
  profileUsernameLabel: string;
  profileUsernamePlaceholder: string;
  profileUsernameHint: string;
  profileUsernameTaken: string;
  profileUsernameInvalid: string;
  profileUsernameAvailable: string;
  profileTabSettings: string;
  profileTabFavorites: string;
  profileTabHistory: string;
  profileHistoryCount: string;
  profileHistoryEmpty: string;
  profileFavoritesEmpty: string;

  // Admin Panel
  adminButton: string;
  adminTitle: string;
  adminSubtitle: string;
  adminUsersTab: string;
  adminActivityTab: string;
  adminRefresh: string;
  adminTotalUsers: string;
  adminActiveNow: string;
  adminListeningNow: string;
  adminSearchPlaceholder: string;
  adminNoUsers: string;
  adminNoActivity: string;
  adminStatusListening: string;
  adminStatusMic: string;
  adminStatusIdle: string;
  adminCurrentTrack: string;
  adminLastAction: string;
  adminLastSeen: string;
  adminJustNow: string;
  adminMinutesAgo: string;
  adminHoursAgo: string;
  adminDaysAgo: string;
  adminLoadError: string;
  adminActions: Record<ActivityActionType, string>;

  // Errors & Fallback
  errorLoadRecommended: string;
  errorInvalidAudioFile: string;
  errorAudioSourceMissing: string;
  errorAudioPlayback: string;
  errorAudioFilePlayback: string;
  errorAudioCors: string;
  errorMicUnsupported: string;
  errorMicDenied: string;
  errorSignInFailed: string;
  errorSignInPopupBlocked: string;
  errorSignInNetwork: string;
  errorSignInUnauthorizedDomain: string;
  errorSignInNotAllowed: string;
  errorSignInEnvironment: string;
  errorProfileSaveFailed: string;
  errorBoundaryTitle: string;
  errorBoundaryReload: string;

  // Audio Studio, FX, Equalizer, Ambient & Sleep Timer
  studioButtonTitle: string;
  studioTitle: string;
  studioSubtitle: string;
  studioReset: string;
  studioOn: string;
  studioOff: string;
  studioEffectsHeading: string;
  studio8DTitle: string;
  studio8DDesc: string;
  studioSlowedTitle: string;
  studioSlowedDesc: string;
  studioBassTitle: string;
  studioBassDesc: string;
  studioEqHeading: string;
  eqPresets: Record<'flat' | 'bass' | 'vocal' | 'cosmic' | 'night', string>;
  studioAmbientHeading: string;
  studioAmbientHint: string;
  studioAmbientVolume: string;
  ambientModes: Record<'off' | 'rain' | 'space' | 'lofi', string>;
  sleepTimerHeading: string;
  sleepMinSuffix: string;
  visualFxHeading: string;
  visualCometTitle: string;
  visualCometDesc: string;
  visualAuroraTitle: string;
  visualAuroraDesc: string;

  // Playlists & Listening History
  playlistsTab: string;
  historyTab: string;
  playlistCreateNew: string;
  playlistNamePlaceholder: string;
  playlistPaletteLabel: string;
  playlistPlanetLabel: string;
  playlistCreateButton: string;
  playlistEmpty: string;
  playlistAddCurrent: string;
  playlistPlayAll: string;
  playlistTrackCount: string;
  historyEmpty: string;
  historyClear: string;

  // Listening Rooms (Watch Party)
  roomButtonTitle: string;
  roomModalTitle: string;
  roomModalSubtitle: string;
  roomCreateTitle: string;
  roomCreateDesc: string;
  roomCreateButton: string;
  roomJoinTitle: string;
  roomCodePlaceholder: string;
  roomJoinButton: string;
  roomActiveLabel: string;
  roomHostBadge: string;
  roomListenerBadge: string;
  roomCopyInvite: string;
  roomCopied: string;
  roomLeave: string;
  roomSignInRequired: string;
  roomNotFound: string;
  roomReactionsLabel: string;
  roomChatTitle: string;
  roomChatButton: string;
  roomChatEmpty: string;
  roomChatPlaceholder: string;
  roomChatSend: string;
  roomChatYou: string;

  // Enhanced Admin Analytics & Announcements
  adminAnalyticsTab: string;
  adminAnnouncementsTab: string;
  adminTopTracksTitle: string;
  adminNoTrackStats: string;
  adminPlaysSuffix: string;
  adminDailyActivityTitle: string;
  adminLanguageBreakdown: string;
  adminBroadcastTitle: string;
  adminBroadcastTitlePlaceholder: string;
  adminBroadcastMessagePlaceholder: string;
  adminBroadcastToneLabel: string;
  adminBroadcastTones: Record<'info' | 'highlight' | 'alert', string>;
  adminBroadcastPublish: string;
  adminBroadcastPublishing: string;
  adminBroadcastActiveList: string;
  adminBroadcastEmpty: string;
  adminBroadcastDelete: string;
  roomChatBgLabel: string;
  roomChatBgs: Record<'nebula' | 'starfield' | 'aurora' | 'sunset' | 'glass', string>;
  roomChatReactAria: string;
  adminChatsTab: string;
  adminChatsEmpty: string;
  adminChatsAllRooms: string;
  adminChatsDeleteMsg: string;
  announcementDismiss: string;

  // Direct Chat (Username-Based, Works Offline + Read Receipts)
  chatButtonTitle: string;
  chatModalTitle: string;
  chatModalSubtitle: string;
  chatSearchPlaceholder: string;
  chatSearchResultsLabel: string;
  chatSuggestedUsersLabel: string;
  chatNoUsersFound: string;
  chatConversationsLabel: string;
  chatNoConversations: string;
  chatWriteButton: string;
  chatBackButton: string;
  chatOnline: string;
  chatOffline: string;
  chatOfflineDeliveryHint: string;
  chatSignInRequired: string;
  chatStatusSending: string;
  chatStatusSent: string;
  chatStatusSeen: string;
  chatStatusFailed: string;
  chatRetryButton: string;
  chatYourUsernameLabel: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  uz: {
    searchButton: 'Qidiruv',
    searchOpenAria: "Qo'shiq qidirishni ochish",
    searchPlaceholder: "Qo'shiq yoki ijrochi qidiring...",
    searchInputAria: "Qo'shiq qidirish",
    searchClearAria: 'Qidiruvni tozalash',
    searchSubmitAria: 'Qidirish',
    searchCollapseAria: "Qidiruvni yig'ish",
    searchCollapseTitle: "Yig'ish",
    searchResultsTitle: 'Qidiruv natijalari',
    recommendedSongsTitle: "Tavsiya etilgan qo'shiqlar",
    close: 'Yopish',
    searchingSongs: "Qo'shiqlar qidirilmoqda...",
    searchNoResults: "Hech qanday qo'shiq topilmadi. Boshqa nom bilan urinib ko'ring.",
    searchError: 'Qidiruvda xatolik yuz berdi. Internet aloqasini tekshiring.',
    fullTrackBadge: "To'liq",
    previewBadge: 'Namuna',
    fullscreenEnter: "To'liq ekran (F)",
    fullscreenExit: "To'liq ekrandan chiqish (F)",

    playerAriaLabel: 'Musiqa va koinot boshqaruvi',
    openPlayer: 'Pleyerni ochish',
    playerLabel: 'Pleyer',
    hidePlayer: 'Pleyerni yashirish (H)',
    liveMicTitle: 'Jonli ovoz va musiqa',
    liveMicSubtitle: 'Mikrofon orqali koinot raqsi',
    noTrackSelected: "Qo'shiq tanlanmagan",
    noTrackSubtitle: 'Qidiring yoki fayl yuklang',
    personalAudioFile: 'Shaxsiy audio fayl',
    externalLinkArtist: 'Tashqi havola',
    unknownSong: "Noma'lum qo'shiq",
    unknownArtist: "Noma'lum ijrochi",
    favoriteSave: "Sevimlilarga qo'shish",
    favoriteRemove: 'Sevimlilardan olish',
    seekAria: "Qo'shiq vaqtini surish",
    shuffleAria: 'Tasodifiy tartib',
    prevTrackAria: "Oldingi qo'shiq",
    nextTrackAria: "Keyingi qo'shiq",
    playAria: 'Ijro etish',
    pauseAria: "To'xtatish",
    repeatAria: 'Takrorlash',
    uploadFileTitle: "Qurilmadan qo'shiq / audio fayl yuklash",
    uploadFileAria: 'Fayl yuklash',
    downloadTrackTitle: "Qo'shiqni yuklab olish",
    downloadTrackAria: "Qo'shiqni yuklab olish",
    micTitle: 'Mikrofon orqali jonli ovoz',
    micAria: 'Mikrofon',
    muteAria: "Ovozni o'chirish",
    unmuteAria: 'Ovozni yoqish',
    lyricsTitle: "Qo'shiq matni",
    lyricsAria: "Qo'shiq matni",
    playlistTitle: 'Navbat va sevimlilar',
    playlistAria: "Ro'yxat",
    volumeLabel: 'Ovoz',
    volumeAria: 'Ovoz balandligi',
    autoMoodLabel: 'Avto',
    autoMoodTitle: 'Musiqaga mos avtomatik rang',
    aligningLyrics: '♪ Matn moslanmoqda...',
    lyricSyncEarlier: "Matnni 0.5s kechiktirish",
    lyricSyncLater: "Matnni 0.5s oldinga surish",
    lyricSyncReset: "Vaqt moslashuvini tiklash",

    queueTab: 'Navbat',
    favoritesTab: 'Sevimlilar',
    fileButton: 'Fayl',
    linkButton: 'Havola',
    urlPlaceholder: 'https://... (MP3 / WAV havola)',
    urlTitlePlaceholder: 'Nomi (ixtiyoriy)',
    addButton: "Qo'shish",
    queueEmpty: "Navbat bo'sh — qo'shiq qidiring yoki fayl yuklang",
    favoritesEmpty: "Hozircha sevimli qo'shiqlar yo'q — yurakchani bosing",
    removeTrackSuffix: "o'chirish",

    cameraViewsAria: "Kamera ko'rinishlari",
    palettesAria: 'Koinot ranglari',
    paletteColorSuffix: 'rangi',
    nextPlanet: 'Keyingi sayyora',
    nextPlanetHint: '(keyingisi uchun yana bosing)',
    cameraViews: {
      galaxy: 'Galaktika',
      planet: 'Sayyora',
      core: 'Markaz',
      voyage: 'Kino',
    },
    palettes: {
      somoni: 'Somoni',
      oltin: 'Oltin',
      aurora: 'Aurora',
      alvon: 'Alvon',
    },
    planetNames: [
      'Halqali Gigant',
      'Moviy Sayyora',
      'Alvon Toshsayyora',
      'Zumrad Muz Giganti',
      'Qizil Mars',
      'Oltin Kristall',
      'Binafsha Gigant',
    ],

    profileButton: 'Profil',
    profileSignInButton: 'Kirish',
    profileSetupTitle: 'Shaxsiy profil yaratish',
    profileSetupSubtitle: "O'zingizga qulay til va profil nomini tanlang",
    profileTitle: 'Shaxsiy profil',
    profileGuestSubtitle: 'Tilni tanlang yoki Google orqali shaxsiy profil oching',
    profileCloudSynced: 'Profil bulutga ulangan',
    profileLanguageLabel: 'Ilova tili',
    profileNameLabel: 'Profil nomi',
    profileNamePlaceholder: 'Ismingizni kiriting...',
    profileAccentLabel: 'Profil rangi',
    profileFavoritesCount: "Saqlangan sevimli qo'shiqlar",
    profileSaveAndContinue: 'Profilni ochish',
    profileSaveChanges: 'Saqlash',
    profileSaving: 'Saqlanmoqda...',
    profileSaved: 'Saqlandi',
    profileSignInGoogle: 'Google bilan profil ochish',
    profileSigningIn: 'Kirilmoqda...',
    profileSignOut: 'Profildan chiqish',
    profileContinueGuest: 'Mehmon sifatida davom etish',
    profileGoogleNote: "Sevimli qo'shiqlaringiz, til va sozlamalaringiz barcha qurilmalarda saqlanadi.",
    profileOrDivider: 'yoki',
    profileLocalTitle: 'Qurilmada shaxsiy profil',
    profileLocalSavedHint: 'Ushbu qurilmada saqlanadi',
    profileLocalCreateButton: 'Profilni saqlash',
    profileUsernameLabel: 'Foydalanuvchi nomi (@username)',
    profileUsernamePlaceholder: 'masalan: ali_07',
    profileUsernameHint: "Lotin harflari, raqam va _ belgisi (kamida 3 ta belgi). Har bir foydalanuvchida takrorlanmas bo'ladi.",
    profileUsernameTaken: "Bu foydalanuvchi nomi allaqachon band. Boshqa nom kiriting.",
    profileUsernameInvalid: "Foydalanuvchi nomi kamida 3 ta lotin harfi, raqam yoki _ dan iborat bo'lsin.",
    profileUsernameAvailable: "Ushbu nom bo'sh",
    profileTabSettings: 'Profil',
    profileTabFavorites: 'Sevimlilar',
    profileTabHistory: 'Eshitilganlar',
    profileHistoryCount: "Eshitilgan qo'shiqlar",
    profileHistoryEmpty: "Hozircha eshitilgan qo'shiqlar yo'q — biror qo'shiqni qo'ying.",
    profileFavoritesEmpty: "Hozircha sevimli qo'shiqlar yo'q — yurakchani bosib saqlang.",

    adminButton: 'Admin',
    adminTitle: 'Admin Panel',
    adminSubtitle: 'Foydalanuvchilar va jonli faoliyat nazorati',
    adminUsersTab: 'Foydalanuvchilar',
    adminActivityTab: 'Faoliyat tarixi',
    adminRefresh: 'Yangilash',
    adminTotalUsers: 'Jami foydalanuvchilar',
    adminActiveNow: 'Hozir faol',
    adminListeningNow: 'Tinglayapti',
    adminSearchPlaceholder: "Ism, email yoki qo'shiq bo'yicha qidirish...",
    adminNoUsers: "Hozircha ro'yxatdan o'tgan foydalanuvchilar yo'q.",
    adminNoActivity: "Hozircha faoliyat yozuvlari yo'q.",
    adminStatusListening: "Qo'shiq tinglayapti",
    adminStatusMic: 'Mikrofon yoqilgan',
    adminStatusIdle: 'Kuzatmoqda',
    adminCurrentTrack: "Hozirgi qo'shiq",
    adminLastAction: "So'nggi harakat",
    adminLastSeen: "So'nggi faollik",
    adminJustNow: 'hozirgina',
    adminMinutesAgo: 'daq oldin',
    adminHoursAgo: 'soat oldin',
    adminDaysAgo: 'kun oldin',
    adminLoadError: "Admin ma'lumotlarini yuklashda xatolik yuz berdi.",
    adminActions: {
      sign_in: 'Profilga kirdi',
      play_track: "Qo'shiq qo'ydi",
      search_song: "Qo'shiq qidirdi",
      toggle_mic: 'Mikrofonni yoqdi',
      add_favorite: "Sevimlilarga qo'shdi",
      change_language: "Tilni o'zgartirdi",
      change_view: "Kamera ko'rinishini o'zgartirdi",
      create_playlist: 'Pleylist yaratdi',
      join_room: 'Kosmik xonaga kirdi',
      audio_fx: 'Ovoz effektini yoqdi',
    },

    errorLoadRecommended: "Tavsiya etilgan qo'shiq yuklanmadi. Qidiruv orqali boshqa qo'shiq tanlang.",
    errorInvalidAudioFile: "Iltimos, audio yoki video-audio fayl tanlang (MP3, WAV, M4A, MP4, OGG, FLAC).",
    errorAudioSourceMissing: 'Audio manbasi topilmadi.',
    errorAudioPlayback: "Qo'shiqni ijro etishda xatolik yuz berdi.",
    errorAudioFilePlayback: "Ushbu audio faylni ijro etib bo'lmadi. Boshqa fayl yoki havolani sinab ko'ring.",
    errorAudioCors: "Havola audio tahliliga ruxsat bermadi. Qurilmangizdan audio fayl yuklashni sinab ko'ring.",
    errorMicUnsupported: "Brauzer mikrofon kirishini qo'llab-quvvatlamaydi.",
    errorMicDenied: 'Mikrofonga ruxsat berilmadi yoki qurilma topilmadi.',
    errorSignInFailed: "Google orqali kirishda xatolik yuz berdi. Qayta urinib ko'ring.",
    errorSignInPopupBlocked: "Brauzer kirish oynasini (popup) blokladi. Popup'ga ruxsat bering yoki saytni yangi tabda oching.",
    errorSignInNetwork: "Google serveriga ulanib bo'lmadi. Internet yoki VPN aloqasini tekshiring.",
    errorSignInUnauthorizedDomain: "Ushbu domen Firebase Auth ro'yxatiga kiritilmagan.",
    errorSignInNotAllowed: "Firebase sozlamalarida Google orqali kirish yoqilmagan.",
    errorSignInEnvironment: "Ushbu oyna muhitida Google kirish cheklangan. Saytni yangi brauzer tabida oching.",
    errorProfileSaveFailed: "Profilni saqlashda xatolik yuz berdi. Qayta urinib ko'ring.",
    errorBoundaryTitle: 'Kutilmagan xatolik yuz berdi',
    errorBoundaryReload: 'Sahifani yangilash',

    studioButtonTitle: 'Ovoz effektlari, ekvalayzer va uyqu taymeri',
    studioTitle: 'Kosmik Ovoz Studiyasi',
    studioSubtitle: '8D audio, ekvalayzer, fokus tovushlari va vizual effektlar',
    studioReset: 'Asliga qaytarish',
    studioOn: 'Yoqilgan',
    studioOff: "O'chiq",
    studioEffectsHeading: 'Kosmik ovoz effektlari',
    studio8DTitle: '8D Fazoviy Audio',
    studio8DDesc: 'Tovush atrofda aylanadi',
    studioSlowedTitle: 'Slowed + Reverb',
    studioSlowedDesc: 'Sekin va kosmik aks-sado',
    studioBassTitle: 'Bass Boost',
    studioBassDesc: 'Chuqur past chastota',
    studioEqHeading: '5 polosali ekvalayzer',
    eqPresets: {
      flat: 'Normal',
      bass: 'Bass',
      vocal: 'Vokal',
      cosmic: 'Kosmik',
      night: 'Tungi',
    },
    studioAmbientHeading: 'Fokus va meditatsiya fon tovushlari',
    studioAmbientHint: "Musiqa bilan birga yoki alohida ishlaydi",
    studioAmbientVolume: 'Fon ovozi',
    ambientModes: {
      off: "O'chiq",
      rain: "Yomg'ir",
      space: 'Koinot',
      lofi: 'Lo-Fi',
    },
    sleepTimerHeading: 'Uyqu taymeri',
    sleepMinSuffix: 'daq',
    visualFxHeading: 'Interaktiv koinot effektlari',
    visualCometTitle: 'Kometa izi',
    visualCometDesc: 'Sichqoncha harakatida yulduz changi',
    visualAuroraTitle: 'Aurora to\'lqinlari',
    visualAuroraDesc: 'Ritmga mos chekka nurlanish',

    playlistsTab: 'Pleylist',
    historyTab: 'Tarix',
    playlistCreateNew: 'Yangi pleylist',
    playlistNamePlaceholder: "Masalan: Tungi parvoz...",
    playlistPaletteLabel: 'Rang',
    playlistPlanetLabel: 'Sayyora',
    playlistCreateButton: 'Yaratish',
    playlistEmpty: "Hozircha shaxsiy pleylist yo'q",
    playlistAddCurrent: "Joriy qo'shiqni qo'shish",
    playlistPlayAll: 'Boshlash',
    playlistTrackCount: "qo'shiq",
    historyEmpty: "Oxirgi tinglangan qo'shiqlar shu yerda ko'rinadi",
    historyClear: 'Tozalash',

    roomButtonTitle: 'Chat',
    roomModalTitle: 'Chat',
    roomModalSubtitle: "Foydalanuvchi nomi orqali topib yozishing",
    roomCreateTitle: 'Yangi chat ochish',
    roomCreateDesc: "Foydalanuvchi nomi orqali do'stlaringizni toping.",
    roomCreateButton: 'Chat boshlash',
    roomJoinTitle: 'Foydalanuvchi qidirish',
    roomCodePlaceholder: 'Foydalanuvchi nomi...',
    roomJoinButton: 'Kirish',
    roomActiveLabel: 'Chat',
    roomHostBadge: 'Boshlovchi',
    roomListenerBadge: 'Ishtirokchi',
    roomCopyInvite: 'Havolani nusxalash',
    roomCopied: 'Nusxalandi!',
    roomLeave: 'Chiqish',
    roomSignInRequired: 'Chatdan foydalanish uchun avval Google orqali kiring.',
    roomNotFound: 'Foydalanuvchi topilmadi.',
    roomReactionsLabel: 'Reaksiyalar',
    roomChatTitle: 'Chat',
    roomChatButton: 'Chat',
    roomChatEmpty: 'Hozircha xabarlar yo‘q. Birinchi bo‘lib yozing!',
    roomChatPlaceholder: 'Xabar yozing...',
    roomChatSend: 'Yuborish',
    roomChatYou: 'Siz',

    adminAnalyticsTab: 'Statistika',
    adminAnnouncementsTab: "E'lonlar",
    adminTopTracksTitle: "TOP-10 eng ko'p tinglangan qo'shiqlar",
    adminNoTrackStats: "Hozircha qo'shiq statistikasi to'planmagan.",
    adminPlaysSuffix: 'marta',
    adminDailyActivityTitle: 'So\'nggi 7 kunlik faollik',
    adminLanguageBreakdown: 'Foydalanuvchi tillari',
    adminBroadcastTitle: "Barcha foydalanuvchilarga e'lon yuborish",
    adminBroadcastTitlePlaceholder: "Sarlavha (masalan: Yangi funksiya!)",
    adminBroadcastMessagePlaceholder: "E'lon matnini yozing...",
    adminBroadcastToneLabel: "Ko'rinish turi",
    adminBroadcastTones: {
      info: "Ma'lumot",
      highlight: 'Muhim',
      alert: 'Ogohlantirish',
    },
    adminBroadcastPublish: "E'lonni yuborish",
    adminBroadcastPublishing: 'Yuborilmoqda...',
    adminBroadcastActiveList: "Faol e'lonlar",
    adminBroadcastEmpty: "Hozircha faol e'lonlar yo'q.",
    adminBroadcastDelete: "O'chirish",
    roomChatBgLabel: 'Chat foni',
    roomChatBgs: {
      nebula: 'Tumanlik',
      starfield: 'Yulduzlar',
      aurora: 'Aurora',
      sunset: 'Shafaq',
      glass: 'Shaffof',
    },
    roomChatReactAria: 'Reaksiya bildirish',
    adminChatsTab: 'Chatlar',
    adminChatsEmpty: 'Hozircha chat yozishmalari yo‘q.',
    adminChatsAllRooms: 'Barcha chatlar',
    adminChatsDeleteMsg: "Xabarni o'chirish",
    announcementDismiss: 'Yopish',

    chatButtonTitle: 'Chat',
    chatModalTitle: 'Chat',
    chatModalSubtitle: "Foydalanuvchi nomi (@username) bo'yicha qidiring va oflayn bo'lsa ham yozing",
    chatSearchPlaceholder: "Foydalanuvchi nomi (@username) qidiring...",
    chatSearchResultsLabel: 'Topilgan foydalanuvchilar',
    chatSuggestedUsersLabel: 'Foydalanuvchilar',
    chatNoUsersFound: "Bunday foydalanuvchi topilmadi.",
    chatConversationsLabel: 'Suhbatlar',
    chatNoConversations: "Hozircha suhbatlar yo'q. Yuqoridan foydalanuvchi nomini qidiring!",
    chatWriteButton: 'Yozish',
    chatBackButton: 'Orqaga',
    chatOnline: 'Onlayn',
    chatOffline: 'Oflayn',
    chatOfflineDeliveryHint: "Oflayn — xabaringiz saqlanadi, kirganda ko'radi",
    chatSignInRequired: "Chatda yozishish uchun avval Google orqali profilga kiring.",
    chatStatusSending: 'Yuborilmoqda',
    chatStatusSent: 'Yuborildi',
    chatStatusSeen: "Ko'rildi",
    chatStatusFailed: 'Borilmadi',
    chatRetryButton: 'Qayta yuborish',
    chatYourUsernameLabel: 'Sizning nomingiz',
  },

  ru: {
    searchButton: 'Поиск',
    searchOpenAria: 'Открыть поиск песен',
    searchPlaceholder: 'Найти песню или исполнителя...',
    searchInputAria: 'Поиск песен',
    searchClearAria: 'Очистить поиск',
    searchSubmitAria: 'Искать',
    searchCollapseAria: 'Свернуть поиск',
    searchCollapseTitle: 'Свернуть',
    searchResultsTitle: 'Результаты поиска',
    recommendedSongsTitle: 'Рекомендуемые треки',
    close: 'Закрыть',
    searchingSongs: 'Поиск песен...',
    searchNoResults: 'Ничего не найдено. Попробуйте другое название.',
    searchError: 'Ошибка поиска. Проверьте подключение к интернету.',
    fullTrackBadge: 'Полный',
    previewBadge: 'Отрывок',
    fullscreenEnter: 'Полный экран (F)',
    fullscreenExit: 'Выйти из полного экрана (F)',

    playerAriaLabel: 'Управление музыкой и космосом',
    openPlayer: 'Открыть плеер',
    playerLabel: 'Плеер',
    hidePlayer: 'Скрыть плеер (H)',
    liveMicTitle: 'Живой звук и музыка',
    liveMicSubtitle: 'Танец космоса через микрофон',
    noTrackSelected: 'Трек не выбран',
    noTrackSubtitle: 'Найдите песню или загрузите файл',
    personalAudioFile: 'Личный аудиофайл',
    externalLinkArtist: 'Внешняя ссылка',
    unknownSong: 'Неизвестный трек',
    unknownArtist: 'Неизвестный исполнитель',
    favoriteSave: 'Добавить в избранное',
    favoriteRemove: 'Убрать из избранного',
    seekAria: 'Перемотка трека',
    shuffleAria: 'Перемешать',
    prevTrackAria: 'Предыдущий трек',
    nextTrackAria: 'Следующий трек',
    playAria: 'Воспроизвести',
    pauseAria: 'Пауза',
    repeatAria: 'Повтор',
    uploadFileTitle: 'Загрузить песню / аудиофайл с устройства',
    uploadFileAria: 'Загрузить файл',
    downloadTrackTitle: 'Скачать песню',
    downloadTrackAria: 'Скачать песню',
    micTitle: 'Живой звук с микрофона',
    micAria: 'Микрофон',
    muteAria: 'Выключить звук',
    unmuteAria: 'Включить звук',
    lyricsTitle: 'Текст песни',
    lyricsAria: 'Текст песни',
    playlistTitle: 'Очередь и избранное',
    playlistAria: 'Плейлист',
    volumeLabel: 'Звук',
    volumeAria: 'Громкость',
    autoMoodLabel: 'Авто',
    autoMoodTitle: 'Автоцвет под настроение музыки',
    aligningLyrics: '♪ Синхронизация текста...',
    lyricSyncEarlier: 'Задержать текст на 0.5с',
    lyricSyncLater: 'Ускорить текст на 0.5с',
    lyricSyncReset: 'Сбросить сдвиг текста',

    queueTab: 'Очередь',
    favoritesTab: 'Избранное',
    fileButton: 'Файл',
    linkButton: 'Ссылка',
    urlPlaceholder: 'https://... (ссылка MP3 / WAV)',
    urlTitlePlaceholder: 'Название (необязательно)',
    addButton: 'Добавить',
    queueEmpty: 'Очередь пуста — найдите песню или загрузите файл',
    favoritesEmpty: 'Пока нет избранных треков — нажмите на сердечко',
    removeTrackSuffix: 'удалить',

    cameraViewsAria: 'Ракурсы камеры',
    palettesAria: 'Цвета космоса',
    paletteColorSuffix: 'палитра',
    nextPlanet: 'Следующая планета',
    nextPlanetHint: '(нажмите ещё раз для следующей)',
    cameraViews: {
      galaxy: 'Галактика',
      planet: 'Планета',
      core: 'Центр',
      voyage: 'Кино',
    },
    palettes: {
      somoni: 'Сомони',
      oltin: 'Золото',
      aurora: 'Аврора',
      alvon: 'Алый',
    },
    planetNames: [
      'Кольцевой гигант',
      'Голубая планета',
      'Алая планета',
      'Изумрудный гигант',
      'Красный Марс',
      'Золотой кристалл',
      'Аметистовый гигант',
    ],

    profileButton: 'Профиль',
    profileSignInButton: 'Войти',
    profileSetupTitle: 'Создание профиля',
    profileSetupSubtitle: 'Выберите удобный язык и имя для вашего профиля',
    profileTitle: 'Личный профиль',
    profileGuestSubtitle: 'Выберите язык интерфейса или войдите через Google',
    profileCloudSynced: 'Профиль синхронизирован в облаке',
    profileLanguageLabel: 'Язык интерфейса',
    profileNameLabel: 'Имя профиля',
    profileNamePlaceholder: 'Введите ваше имя...',
    profileAccentLabel: 'Цвет профиля',
    profileFavoritesCount: 'Сохранённых треков в избранном',
    profileSaveAndContinue: 'Открыть профиль',
    profileSaveChanges: 'Сохранить',
    profileSaving: 'Сохранение...',
    profileSaved: 'Сохранено',
    profileSignInGoogle: 'Войти через Google',
    profileSigningIn: 'Вход...',
    profileSignOut: 'Выйти из профиля',
    profileContinueGuest: 'Продолжить как гость',
    profileGoogleNote: 'Ваши избранные треки, язык и настройки сохранятся на всех устройствах.',
    profileOrDivider: 'или',
    profileLocalTitle: 'Локальный профиль на устройстве',
    profileLocalSavedHint: 'Сохранено на этом устройстве',
    profileLocalCreateButton: 'Сохранить профиль',
    profileUsernameLabel: 'Имя пользователя (@username)',
    profileUsernamePlaceholder: 'например: ali_07',
    profileUsernameHint: 'Латинские буквы, цифры и _ (минимум 3 символа). Уникально для каждого пользователя.',
    profileUsernameTaken: 'Это имя пользователя уже занято. Выберите другое.',
    profileUsernameInvalid: 'Минимум 3 символа: латинские буквы, цифры или _.',
    profileUsernameAvailable: 'Имя свободно',
    profileTabSettings: 'Профиль',
    profileTabFavorites: 'Избранное',
    profileTabHistory: 'Прослушанные',
    profileHistoryCount: 'Прослушанные треки',
    profileHistoryEmpty: 'Пока нет прослушанных треков — включите любую песню.',
    profileFavoritesEmpty: 'Пока нет избранных треков — нажмите на сердечко.',

    adminButton: 'Админ',
    adminTitle: 'Админ-панель',
    adminSubtitle: 'Пользователи и мониторинг активности',
    adminUsersTab: 'Пользователи',
    adminActivityTab: 'История действий',
    adminRefresh: 'Обновить',
    adminTotalUsers: 'Всего пользователей',
    adminActiveNow: 'Активны сейчас',
    adminListeningNow: 'Слушают',
    adminSearchPlaceholder: 'Поиск по имени, email или треку...',
    adminNoUsers: 'Пока нет зарегистрированных пользователей.',
    adminNoActivity: 'Пока нет записей активности.',
    adminStatusListening: 'Слушает музыку',
    adminStatusMic: 'Микрофон включён',
    adminStatusIdle: 'В сети / просмотр',
    adminCurrentTrack: 'Текущий трек',
    adminLastAction: 'Последнее действие',
    adminLastSeen: 'Активность',
    adminJustNow: 'только что',
    adminMinutesAgo: 'мин назад',
    adminHoursAgo: 'ч назад',
    adminDaysAgo: 'дн назад',
    adminLoadError: 'Не удалось загрузить данные администратора.',
    adminActions: {
      sign_in: 'Вошёл в профиль',
      play_track: 'Включил трек',
      search_song: 'Искал песню',
      toggle_mic: 'Включил микрофон',
      add_favorite: 'Добавил в избранное',
      change_language: 'Сменил язык',
      change_view: 'Сменил ракурс камеры',
      create_playlist: 'Создал плейлист',
      join_room: 'Вошёл в комнату',
      audio_fx: 'Включил аудиоэффект',
    },

    errorLoadRecommended: 'Не удалось загрузить рекомендованный трек. Выберите другой через поиск.',
    errorInvalidAudioFile: 'Пожалуйста, выберите аудио- или видеофайл (MP3, WAV, M4A, MP4, OGG, FLAC).',
    errorAudioSourceMissing: 'Источник аудио не найден.',
    errorAudioPlayback: 'Ошибка при воспроизведении трека.',
    errorAudioFilePlayback: 'Не удалось воспроизвести этот файл. Попробуйте другой.',
    errorAudioCors: 'Ссылка не поддерживает анализ звука. Загрузите аудиофайл с устройства.',
    errorMicUnsupported: 'Браузер не поддерживает доступ к микрофону.',
    errorMicDenied: 'Нет доступа к микрофону или устройство не найдено.',
    errorSignInFailed: 'Не удалось войти через Google. Попробуйте ещё раз.',
    errorSignInPopupBlocked: 'Браузер заблокировал всплывающее окно входа. Разрешите всплывающие окна или откройте сайт в новой вкладке.',
    errorSignInNetwork: 'Нет связи с сервером Google. Проверьте интернет или VPN.',
    errorSignInUnauthorizedDomain: 'Этот домен не добавлен в список разрешённых Firebase Auth.',
    errorSignInNotAllowed: 'Вход через Google не включён в настройках Firebase.',
    errorSignInEnvironment: 'Вход через Google ограничен в этом окне. Откройте сайт в новой вкладке браузера.',
    errorProfileSaveFailed: 'Не удалось сохранить профиль. Попробуйте ещё раз.',
    errorBoundaryTitle: 'Произошла непредвиденная ошибка',
    errorBoundaryReload: 'Обновить страницу',

    studioButtonTitle: 'Звуковые эффекты, эквалайзер и таймер сна',
    studioTitle: 'Космическая Аудио-Студия',
    studioSubtitle: '8D аудио, эквалайзер, фоновые звуки и визуальные эффекты',
    studioReset: 'Сбросить',
    studioOn: 'Вкл',
    studioOff: 'Выкл',
    studioEffectsHeading: 'Космические аудиоэффекты',
    studio8DTitle: '8D Объёмный Звук',
    studio8DDesc: 'Звук вращается вокруг вас',
    studioSlowedTitle: 'Slowed + Reverb',
    studioSlowedDesc: 'Замедление и космическое эхо',
    studioBassTitle: 'Bass Boost',
    studioBassDesc: 'Глубокий объёмный бас',
    studioEqHeading: '5-полосный эквалайзер',
    eqPresets: {
      flat: 'Ровный',
      bass: 'Бас',
      vocal: 'Вокал',
      cosmic: 'Космос',
      night: 'Ночь',
    },
    studioAmbientHeading: 'Фоновые звуки для фокуса и отдыха',
    studioAmbientHint: 'Работает вместе с музыкой или отдельно',
    studioAmbientVolume: 'Громкость фона',
    ambientModes: {
      off: 'Выкл',
      rain: 'Дождь',
      space: 'Космос',
      lofi: 'Lo-Fi',
    },
    sleepTimerHeading: 'Таймер сна',
    sleepMinSuffix: 'мин',
    visualFxHeading: 'Интерактивные эффекты космоса',
    visualCometTitle: 'След кометы',
    visualCometDesc: 'Звёздная пыль за движением курсора',
    visualAuroraTitle: 'Волны Авроры',
    visualAuroraDesc: 'Сияние по краям в такт музыке',

    playlistsTab: 'Плейлисты',
    historyTab: 'История',
    playlistCreateNew: 'Новый плейлист',
    playlistNamePlaceholder: 'Например: Ночной полёт...',
    playlistPaletteLabel: 'Палитра',
    playlistPlanetLabel: 'Планета',
    playlistCreateButton: 'Создать',
    playlistEmpty: 'Пока нет личных плейлистов',
    playlistAddCurrent: 'Добавить текущий трек',
    playlistPlayAll: 'Слушать',
    playlistTrackCount: 'тр.',
    historyEmpty: 'Здесь появятся недавно прослушанные треки',
    historyClear: 'Очистить',

    roomButtonTitle: 'Чат',
    roomModalTitle: 'Чат',
    roomModalSubtitle: 'Найдите пользователя по имени и напишите сообщение',
    roomCreateTitle: 'Новый чат',
    roomCreateDesc: 'Найдите друзей по уникальному имени пользователя.',
    roomCreateButton: 'Начать чат',
    roomJoinTitle: 'Поиск пользователя',
    roomCodePlaceholder: 'Имя пользователя...',
    roomJoinButton: 'Открыть',
    roomActiveLabel: 'Чат',
    roomHostBadge: 'Ведущий',
    roomListenerBadge: 'Участник',
    roomCopyInvite: 'Копировать ссылку',
    roomCopied: 'Скопировано!',
    roomLeave: 'Выйти',
    roomSignInRequired: 'Войдите через Google, чтобы пользоваться чатом.',
    roomNotFound: 'Пользователь не найден.',
    roomReactionsLabel: 'Реакции',
    roomChatTitle: 'Чат',
    roomChatButton: 'Чат',
    roomChatEmpty: 'Сообщений пока нет. Напишите первым!',
    roomChatPlaceholder: 'Напишите сообщение...',
    roomChatSend: 'Отправить',
    roomChatYou: 'Вы',

    adminAnalyticsTab: 'Статистика',
    adminAnnouncementsTab: 'Объявления',
    adminTopTracksTitle: 'ТОП-10 самых популярных треков',
    adminNoTrackStats: 'Статистика по трекам пока не собрана.',
    adminPlaysSuffix: 'раз',
    adminDailyActivityTitle: 'Активность за последние 7 дней',
    adminLanguageBreakdown: 'Языки пользователей',
    adminBroadcastTitle: 'Отправить объявление всем пользователям',
    adminBroadcastTitlePlaceholder: 'Заголовок (например: Новое обновление!)',
    adminBroadcastMessagePlaceholder: 'Введите текст объявления...',
    adminBroadcastToneLabel: 'Стиль баннера',
    adminBroadcastTones: {
      info: 'Инфо',
      highlight: 'Важно',
      alert: 'Внимание',
    },
    adminBroadcastPublish: 'Опубликовать',
    adminBroadcastPublishing: 'Публикация...',
    adminBroadcastActiveList: 'Активные объявления',
    adminBroadcastEmpty: 'Активных объявлений пока нет.',
    adminBroadcastDelete: 'Удалить',
    roomChatBgLabel: 'Фон чата',
    roomChatBgs: {
      nebula: 'Туманность',
      starfield: 'Звёзды',
      aurora: 'Аврора',
      sunset: 'Закат',
      glass: 'Прозрачный',
    },
    roomChatReactAria: 'Реакция на сообщение',
    adminChatsTab: 'Чаты',
    adminChatsEmpty: 'Сообщений в чатах пока нет.',
    adminChatsAllRooms: 'Все чаты',
    adminChatsDeleteMsg: 'Удалить сообщение',
    announcementDismiss: 'Закрыть',

    chatButtonTitle: 'Чат',
    chatModalTitle: 'Чат',
    chatModalSubtitle: 'Ищите по @username и пишите даже если собеседник офлайн',
    chatSearchPlaceholder: 'Поиск по имени (@username)...',
    chatSearchResultsLabel: 'Найденные пользователи',
    chatSuggestedUsersLabel: 'Пользователи',
    chatNoUsersFound: 'Пользователь не найден.',
    chatConversationsLabel: 'Диалоги',
    chatNoConversations: 'Диалогов пока нет. Найдите пользователя через поиск выше!',
    chatWriteButton: 'Написать',
    chatBackButton: 'Назад',
    chatOnline: 'В сети',
    chatOffline: 'Офлайн',
    chatOfflineDeliveryHint: 'Офлайн — сообщение сохранится и придёт, когда зайдёт',
    chatSignInRequired: 'Войдите через Google, чтобы общаться в чате.',
    chatStatusSending: 'Отправка',
    chatStatusSent: 'Отправлено',
    chatStatusSeen: 'Прочитано',
    chatStatusFailed: 'Не доставлено',
    chatRetryButton: 'Повторить',
    chatYourUsernameLabel: 'Ваше имя',
  },

  en: {
    searchButton: 'Search',
    searchOpenAria: 'Open song search',
    searchPlaceholder: 'Search song or artist...',
    searchInputAria: 'Search songs',
    searchClearAria: 'Clear search',
    searchSubmitAria: 'Search',
    searchCollapseAria: 'Collapse search',
    searchCollapseTitle: 'Collapse',
    searchResultsTitle: 'Search results',
    recommendedSongsTitle: 'Recommended songs',
    close: 'Close',
    searchingSongs: 'Searching songs...',
    searchNoResults: 'No songs found. Try a different title.',
    searchError: 'Search error. Please check your connection.',
    fullTrackBadge: 'Full',
    previewBadge: 'Preview',
    fullscreenEnter: 'Fullscreen (F)',
    fullscreenExit: 'Exit fullscreen (F)',

    playerAriaLabel: 'Music and universe controls',
    openPlayer: 'Open player',
    playerLabel: 'Player',
    hidePlayer: 'Hide player (H)',
    liveMicTitle: 'Live voice & music',
    liveMicSubtitle: 'Cosmic dance via microphone',
    noTrackSelected: 'No track selected',
    noTrackSubtitle: 'Search a song or upload a file',
    personalAudioFile: 'Local audio file',
    externalLinkArtist: 'External link',
    unknownSong: 'Unknown track',
    unknownArtist: 'Unknown artist',
    favoriteSave: 'Add to favorites',
    favoriteRemove: 'Remove from favorites',
    seekAria: 'Seek track position',
    shuffleAria: 'Shuffle',
    prevTrackAria: 'Previous track',
    nextTrackAria: 'Next track',
    playAria: 'Play',
    pauseAria: 'Pause',
    repeatAria: 'Repeat',
    uploadFileTitle: 'Upload song / audio file from device',
    uploadFileAria: 'Upload file',
    downloadTrackTitle: 'Download song',
    downloadTrackAria: 'Download song',
    micTitle: 'Live microphone input',
    micAria: 'Microphone',
    muteAria: 'Mute',
    unmuteAria: 'Unmute',
    lyricsTitle: 'Song lyrics',
    lyricsAria: 'Song lyrics',
    playlistTitle: 'Queue and favorites',
    playlistAria: 'Playlist',
    volumeLabel: 'Volume',
    volumeAria: 'Volume level',
    autoMoodLabel: 'Auto',
    autoMoodTitle: 'Automatic mood color palette',
    aligningLyrics: '♪ Syncing lyrics...',
    lyricSyncEarlier: 'Delay lyrics by 0.5s',
    lyricSyncLater: 'Advance lyrics by 0.5s',
    lyricSyncReset: 'Reset lyric timing offset',

    queueTab: 'Queue',
    favoritesTab: 'Favorites',
    fileButton: 'File',
    linkButton: 'Link',
    urlPlaceholder: 'https://... (MP3 / WAV URL)',
    urlTitlePlaceholder: 'Title (optional)',
    addButton: 'Add',
    queueEmpty: 'Queue is empty — search a song or upload a file',
    favoritesEmpty: 'No favorite tracks yet — tap the heart icon',
    removeTrackSuffix: 'remove',

    cameraViewsAria: 'Camera views',
    palettesAria: 'Cosmic palettes',
    paletteColorSuffix: 'palette',
    nextPlanet: 'Next planet',
    nextPlanetHint: '(click again for next planet)',
    cameraViews: {
      galaxy: 'Galaxy',
      planet: 'Planet',
      core: 'Core',
      voyage: 'Cinema',
    },
    palettes: {
      somoni: 'Nebula',
      oltin: 'Gold',
      aurora: 'Aurora',
      alvon: 'Crimson',
    },
    planetNames: [
      'Ringed Giant',
      'Ocean World',
      'Crimson World',
      'Emerald Ice Giant',
      'Red Mars',
      'Golden Crystal',
      'Amethyst Giant',
    ],

    profileButton: 'Profile',
    profileSignInButton: 'Sign in',
    profileSetupTitle: 'Create Personal Profile',
    profileSetupSubtitle: 'Choose your preferred language and profile name',
    profileTitle: 'Personal Profile',
    profileGuestSubtitle: 'Pick your language or sign in with Google to save your profile',
    profileCloudSynced: 'Synced to your cloud profile',
    profileLanguageLabel: 'Interface Language',
    profileNameLabel: 'Display Name',
    profileNamePlaceholder: 'Enter your name...',
    profileAccentLabel: 'Profile Accent',
    profileFavoritesCount: 'Saved favorite tracks',
    profileSaveAndContinue: 'Launch Profile',
    profileSaveChanges: 'Save Changes',
    profileSaving: 'Saving...',
    profileSaved: 'Saved',
    profileSignInGoogle: 'Sign in with Google',
    profileSigningIn: 'Signing in...',
    profileSignOut: 'Sign Out',
    profileContinueGuest: 'Continue as guest',
    profileGoogleNote: 'Your favorite songs, language, and cosmic settings sync across devices.',
    profileOrDivider: 'or',
    profileLocalTitle: 'Local profile on this device',
    profileLocalSavedHint: 'Saved on this device',
    profileLocalCreateButton: 'Save Profile',
    profileUsernameLabel: 'Unique Username (@username)',
    profileUsernamePlaceholder: 'e.g. ali_07',
    profileUsernameHint: 'Letters, numbers, and _ (min 3 characters). Must be unique across all users.',
    profileUsernameTaken: 'This username is already taken. Please pick another.',
    profileUsernameInvalid: 'Username must be at least 3 characters (a-z, 0-9, _).',
    profileUsernameAvailable: 'Username is available',
    profileTabSettings: 'Profile',
    profileTabFavorites: 'Favorites',
    profileTabHistory: 'Listened',
    profileHistoryCount: 'Listened songs',
    profileHistoryEmpty: 'No listened songs yet — play any track to build your history.',
    profileFavoritesEmpty: 'No favorite songs yet — tap the heart icon to save.',

    adminButton: 'Admin',
    adminTitle: 'Admin Panel',
    adminSubtitle: 'Registered users and live activity monitor',
    adminUsersTab: 'Users',
    adminActivityTab: 'Activity Log',
    adminRefresh: 'Refresh',
    adminTotalUsers: 'Total Users',
    adminActiveNow: 'Active Now',
    adminListeningNow: 'Listening',
    adminSearchPlaceholder: 'Filter by name, email, or song...',
    adminNoUsers: 'No registered users yet.',
    adminNoActivity: 'No activity events recorded yet.',
    adminStatusListening: 'Listening',
    adminStatusMic: 'Live Mic',
    adminStatusIdle: 'Browsing',
    adminCurrentTrack: 'Current Track',
    adminLastAction: 'Last Action',
    adminLastSeen: 'Last Active',
    adminJustNow: 'just now',
    adminMinutesAgo: 'm ago',
    adminHoursAgo: 'h ago',
    adminDaysAgo: 'd ago',
    adminLoadError: 'Failed to load admin data.',
    adminActions: {
      sign_in: 'Signed in',
      play_track: 'Played track',
      search_song: 'Searched song',
      toggle_mic: 'Enabled microphone',
      add_favorite: 'Saved favorite',
      change_language: 'Changed language',
      change_view: 'Switched camera view',
      create_playlist: 'Created playlist',
      join_room: 'Joined listening room',
      audio_fx: 'Toggled audio FX',
    },

    errorLoadRecommended: 'Could not load recommended song. Please search for another track.',
    errorInvalidAudioFile: 'Please select an audio or video-audio file (MP3, WAV, M4A, MP4, OGG, FLAC).',
    errorAudioSourceMissing: 'Audio source not found.',
    errorAudioPlayback: 'Error playing this track.',
    errorAudioFilePlayback: 'Could not play this audio file. Try another file or link.',
    errorAudioCors: 'This link blocked audio analysis. Try uploading a local audio file.',
    errorMicUnsupported: 'Your browser does not support microphone access.',
    errorMicDenied: 'Microphone permission denied or no device found.',
    errorSignInFailed: 'Google sign-in failed. Please try again.',
    errorSignInPopupBlocked: 'Your browser blocked the sign-in popup. Allow popups or open the app in a new tab.',
    errorSignInNetwork: 'Could not reach Google servers. Check your internet connection or VPN.',
    errorSignInUnauthorizedDomain: 'This domain is not authorized in Firebase Authentication.',
    errorSignInNotAllowed: 'Google sign-in is not enabled in Firebase Authentication.',
    errorSignInEnvironment: 'Google sign-in is restricted inside this embedded frame. Open the app in a new browser tab.',
    errorProfileSaveFailed: 'Could not save profile. Please try again.',
    errorBoundaryTitle: 'Something went wrong',
    errorBoundaryReload: 'Reload page',

    studioButtonTitle: 'Audio FX, equalizer & sleep timer',
    studioTitle: 'Cosmic Audio Studio',
    studioSubtitle: '8D audio, equalizer, focus soundscapes & visual effects',
    studioReset: 'Reset',
    studioOn: 'On',
    studioOff: 'Off',
    studioEffectsHeading: 'Cosmic audio effects',
    studio8DTitle: '8D Spatial Audio',
    studio8DDesc: 'Sound orbits smoothly around you',
    studioSlowedTitle: 'Slowed + Reverb',
    studioSlowedDesc: 'Dreamy tempo & cosmic hall tail',
    studioBassTitle: 'Bass Boost',
    studioBassDesc: 'Deep sub-bass warmth',
    studioEqHeading: '5-Band Equalizer',
    eqPresets: {
      flat: 'Flat',
      bass: 'Bass',
      vocal: 'Vocal',
      cosmic: 'Cosmic',
      night: 'Night',
    },
    studioAmbientHeading: 'Focus & meditation ambient sounds',
    studioAmbientHint: 'Mix under music or play solo',
    studioAmbientVolume: 'Ambient level',
    ambientModes: {
      off: 'Off',
      rain: 'Rain',
      space: 'Space',
      lofi: 'Lo-Fi',
    },
    sleepTimerHeading: 'Sleep Timer',
    sleepMinSuffix: 'min',
    visualFxHeading: 'Interactive cosmic effects',
    visualCometTitle: 'Comet Trail',
    visualCometDesc: 'Stardust sparks follow your cursor',
    visualAuroraTitle: 'Aurora Waves',
    visualAuroraDesc: 'Rhythm-reactive horizon glow',

    playlistsTab: 'Playlists',
    historyTab: 'History',
    playlistCreateNew: 'New playlist',
    playlistNamePlaceholder: 'e.g. Night Flight...',
    playlistPaletteLabel: 'Palette',
    playlistPlanetLabel: 'Planet',
    playlistCreateButton: 'Create',
    playlistEmpty: 'No custom playlists yet',
    playlistAddCurrent: 'Add current track',
    playlistPlayAll: 'Play',
    playlistTrackCount: 'tracks',
    historyEmpty: 'Recently played tracks will appear here',
    historyClear: 'Clear',

    roomButtonTitle: 'Chat',
    roomModalTitle: 'Chat',
    roomModalSubtitle: 'Search users by unique username and message anytime',
    roomCreateTitle: 'New chat',
    roomCreateDesc: 'Find friends by their unique username.',
    roomCreateButton: 'Start Chat',
    roomJoinTitle: 'Search username',
    roomCodePlaceholder: 'Username...',
    roomJoinButton: 'Open',
    roomActiveLabel: 'Chat',
    roomHostBadge: 'Host',
    roomListenerBadge: 'Member',
    roomCopyInvite: 'Copy invite link',
    roomCopied: 'Copied!',
    roomLeave: 'Leave',
    roomSignInRequired: 'Please sign in with Google to use Chat.',
    roomNotFound: 'User not found.',
    roomReactionsLabel: 'Reactions',
    roomChatTitle: 'Chat',
    roomChatButton: 'Chat',
    roomChatEmpty: 'No messages yet. Say hello!',
    roomChatPlaceholder: 'Type a message...',
    roomChatSend: 'Send',
    roomChatYou: 'You',

    adminAnalyticsTab: 'Analytics',
    adminAnnouncementsTab: 'Announcements',
    adminTopTracksTitle: 'Top 10 Most Played Songs',
    adminNoTrackStats: 'No track play stats recorded yet.',
    adminPlaysSuffix: 'plays',
    adminDailyActivityTitle: 'Activity over the last 7 days',
    adminLanguageBreakdown: 'User languages',
    adminBroadcastTitle: 'Send announcement to all users',
    adminBroadcastTitlePlaceholder: 'Title (e.g. New Feature!)',
    adminBroadcastMessagePlaceholder: 'Write your broadcast message...',
    adminBroadcastToneLabel: 'Banner tone',
    adminBroadcastTones: {
      info: 'Info',
      highlight: 'Highlight',
      alert: 'Alert',
    },
    adminBroadcastPublish: 'Publish',
    adminBroadcastPublishing: 'Publishing...',
    adminBroadcastActiveList: 'Active announcements',
    adminBroadcastEmpty: 'No active announcements right now.',
    adminBroadcastDelete: 'Delete',
    roomChatBgLabel: 'Chat background',
    roomChatBgs: {
      nebula: 'Nebula',
      starfield: 'Starfield',
      aurora: 'Aurora',
      sunset: 'Sunset',
      glass: 'Glass',
    },
    roomChatReactAria: 'React to message',
    adminChatsTab: 'Chats',
    adminChatsEmpty: 'No chat messages yet.',
    adminChatsAllRooms: 'All chats',
    adminChatsDeleteMsg: 'Delete message',
    announcementDismiss: 'Dismiss',

    chatButtonTitle: 'Chat',
    chatModalTitle: 'Chat',
    chatModalSubtitle: 'Search by @username and message even if they are offline',
    chatSearchPlaceholder: 'Search by username (@username)...',
    chatSearchResultsLabel: 'Matching users',
    chatSuggestedUsersLabel: 'People on SamoVibe',
    chatNoUsersFound: 'No user found with that username.',
    chatConversationsLabel: 'Conversations',
    chatNoConversations: 'No conversations yet. Search a username above to start chatting!',
    chatWriteButton: 'Message',
    chatBackButton: 'Back',
    chatOnline: 'Online',
    chatOffline: 'Offline',
    chatOfflineDeliveryHint: 'Offline — your message is saved for when they return',
    chatSignInRequired: 'Please sign in with Google to start chatting.',
    chatStatusSending: 'Sending',
    chatStatusSent: 'Sent',
    chatStatusSeen: 'Seen',
    chatStatusFailed: 'Not delivered',
    chatRetryButton: 'Retry',
    chatYourUsernameLabel: 'Your handle',
  },
};
