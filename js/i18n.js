export const STRINGS = {
  az: {
    // home
    continue: 'Davam et', dailyGoal: 'Bugünkü hədəf', gates: 'keçid', days: 'gün', goalDone: 'Hədəf tamamlandı!', plan: 'Bugünkü məşq', planSteps: { tuner: 'Köklə', hold: 'Uzun nota', lesson: 'Dərs' }, planDone: 'Bugünkü məşq tamamdır! Əhsən!', stars: 'ulduz',
    week: ['B.e', 'Ç.a', 'Ç', 'C.a', 'C', 'Ş', 'B'], tools: 'Alətlər', path: 'Uçuş yolu', locked: 'Əvvəl “{n}” dərsində 1 ulduz qazan',
    greet: 'Salam! Mən sənin səsinlə uçuram. Başlayaq?', greetBack: 'Səni görməyə şadam! Bu gün də uçaq?', greetStreak: 'Əla! {n} gündür ara vermirsən!', greetDone: 'Bugünkü hədəf hazırdır. Sən əlasan!',
    tapMe: ['Notanı uzun saxla, daha düz uçuram.', 'Kamanı sakit və düz çək.', 'Əvvəl dinlə, sonra çal.', 'Səhv etmək olar, belə öyrənirik!', 'Kaman hələ çətindirsə, simi barmağınla dart.', 'Skripkan yoxdursa, oxuya da bilərsən.', 'Hər gün 5 dəqiqə möcüzə yaradır.'],
    privacy: 'Mikrofon səsi yalnız bu cihazda işlənir. Heç nə yazılmır və göndərilmir.', privacyLink: 'Məxfilik',
    // tools
    tuner: 'Kökləmə', hold: 'Uzun nota', quiz: 'Nota oyunu', metronome: 'Metronom', bpm: 'dəqiqədə vurğu', wardrobe: 'Geyimlər', awards: 'Nailiyyətlər', report: 'Həftəlik hesabat',
    // settings
    settings: 'Parametrlər', language: 'Dil', names: 'Nota adları', solfege: 'Do Re Mi', letters: 'C D E', level: 'Çətinlik', easy: 'Asan', medium: 'Orta', hard: 'Çətin',
    mode: 'Rejim', game: 'Oyun', practice: 'Məşq', practiceWhy: 'Məşqdə boru səni gözləyir, ürək itmir, ulduz verilmir.', listen: 'Notanı əvvəlcə eşit', tone: 'Məşqdə notanın səsi', tones: { short: 'Qısa', long: 'Uzun', always: 'Davamlı' }, toneWhy: { short: 'Nota qısa səslənir, sonra sən çal.', long: 'Nota uzun səslənir, sonra sən çal.', always: 'Nota boru keçilənə kimi səslənir, onunla birgə çal. Qulaqlıqla daha yaxşı işləyir.' }, toneMuted: '🔇 Notanın səsi söndürülüb. Açmaq üçün birini seç.', toneSetting: 'Davamlı: nota boru keçilənə kimi səslənir. Qulaqlıqla daha yaxşı işləyir.', sound: 'Səs effektləri', hints: 'Nota köməyi', board: 'Qrif', staff: 'Not yazısı', changeHint: 'Qrif və not yazısı arasında keç',
    tuning: 'Lya səsi (Hz)', anyOctave: 'İstənilən oktava', anyOctaveWhy: 'Oxuyanlar üçün: notanı öz səs hündürlüyündə oxumaq olar. Skripkada söndür.', unlockAll: 'Bütün dərslər açıq (müəllim üçün)', on: 'Bəli', off: 'Xeyr', close: 'Bağla', recalibrate: '🤫 Otağı yenidən ölç', recalibrated: 'Növbəti oyunda otağın səsi yenidən ölçüləcək.',
    testReport: 'Sınaq hesabatı', testReportWhy: 'Son oyunlarda hansı notanın istəndiyi və nəyin eşidildiyi yazılıb. Səsin özü yazılmır. Kopyala və proqramı düzəldənə göndər.', testReportEmpty: 'Hələ hesabat yoxdur. Əvvəl bir dərs oyna.',
    reset: 'Nəticələri sil', resetSure: 'Bütün ulduzlar və nəticələr silinsin? Geri qaytarmaq olmaz.', resetYes: 'Bəli, sil', cancel: 'Yox',
    // players
    players: 'Oyunçular', player: 'Oyunçu', playersWhy: 'Hər uşağın öz ulduzları olur. Adlar yalnız bu cihazda qalır.', myName: 'Adım', newPlayer: 'Yeni oyunçu', nameHint: 'Ad', deletePlayer: '{n}: sil', greetName: 'Salam, {n}! Mən sənin səsinlə uçuram. Başlayaq?', greetNameBack: '{n}, səni görməyə şadam! Uçaq?',
    transferShort: 'Köçürmə', transfer: 'Başqa cihaza köçür', transferWhy: 'Kodu kopyala və yeni cihazda bu pəncərədəki ikinci xanaya yapışdır.', transferOut: 'Mənim kodum', transferIn: 'Başqa cihazdan gələn kod', copy: 'Kopyala', copied: 'Kopyalandı', restore: 'Bərpa et (indiki nəticələri əvəz edir)', codeBad: 'Kod düzgün deyil',
    // microphone
    ready: 'Hazırsan?', micWhy: 'Mikrofona icazə ver ki, quş səsini eşitsin.', micStart: 'Mikrofonu aç', quiet: 'Şşş… 2 saniyə sakit ol', quietWhy: 'Otağın səsini ölçürəm.',
    noisy: 'Otaq səs-küylüdür', noisyWhy: 'Daha sakit yerdə quş səni yaxşı eşidəcək.', tryAgain: 'Yenidən yoxla', playAnyway: 'Yenə də oyna',
    micDenied: 'Mikrofona icazə verilmədi. Parametrlərdən icazə ver və yenidən yoxla.', micMissing: 'Mikrofon tapılmadı.', micError: 'Mikrofon açılmadı. Başqa tətbiq istifadə edə bilər.', micLost: 'Mikrofon ayrıldı.',
    // game
    go: 'Uçaq!', howto: 'Borudakı notanı çal və ya oxu.', howtoPractice: 'Məşq rejimi: boru səni gözləyəcək, tələsmə.', melody: '🔊 Mahnını dinlə', stop: '⏹ Dayandır',
    paused: 'Fasilə', resume: 'Davam et', restart: 'Yenidən', menu: 'Menyu', next: 'Növbəti', pauseBtn: 'Fasilə', listenBtn: 'Notanı dinlə', muteBtn: 'Notanın səsini söndür', back: 'Geri',
    win: 'Əla! Sən bacardın!', lose: 'Az qaldı! Bir də yoxla', flightOver: 'Əla uçuş idi!', practiceDone: 'Məşq tamamlandı!', score: 'Xal', record: 'Yeni rekord!', cleared: 'Keçid', inTune: 'Dəqiq nota', weak: 'Bu notaları məşq et:', newAward: 'Yeni nailiyyət!', newReward: 'Yeni geyim açıldı!',
    allFlat: 'Bütün notalar bir az alçaq çıxır. Bəlkə skripka köksüzdür?', allSharp: 'Bütün notalar bir az hündür çıxır. Bəlkə skripka köksüzdür?', playForStars: 'İndi ulduz üçün!', medals: ['', 'Bürünc medal!', 'Gümüş medal!', 'Qızıl medal!'], tipSilver: 'Gümüş medal üçün orta səviyyədə də 3 ulduz topla.', tipGold: 'Qızıl medal üçün çətin səviyyədə də 3 ulduz topla.', tipStars: '3 ulduz üçün notaları dəqiq saxla.', tipPractice: 'Çətindirsə, məşq rejimini yoxla.', startPractice: 'Məşq et',
    higher: '⬆️ bir az yuxarı', lower: '⬇️ bir az aşağı', great: '✅ Dəqiq!', silent: 'Səni eşitmirəm', listening: '👂 Dinlə…', waiting: 'Səni gözləyirəm…', cents: 'sent', perfect: 'Dəqiq!', combo: 'ardıcıl',
    string: '{n} simi', fingers: ['açıq sim', '1-ci barmaq', '2-ci barmaq', '3-cü barmaq', '4-cü barmaq'], low: 'aşağı', high: 'yuxarı',
    // tuner
    tunerHow: 'Bir simi çal. Göstərici yaşıl olanda sim köklənib.', auto: 'Avto', tighten: '⬆️ Aşağıdır: simi bir az dart', loosen: '⬇️ Yuxarıdır: simi bir az boşalt', tuned: '✅ Köklənib!', allTuned: '🎉 Skripka kökləndi!', tunerSafe: 'Simi çox yavaş dart, tez dartsan qırıla bilər. Kiçiksənsə, böyükdən kömək istə.', playString: 'Səsini dinlə', far: 'Bu simdən çox uzaqdır',
    // long note
    holdHow: 'Notanı {n} saniyə dəqiq saxla, şar böyüsün!', holdPick: 'Nota seç', best: 'Ən yaxşı', seconds: 'san', holdWin: 'Şar uçdu! 🎈', holdAgain: 'Bir də', steady: 'Titrəmə', holdStart: 'Çalmağa başla…',
    // quiz
    quizHow: 'Mikrofon lazım deyil.', quizEar: 'Qulaq oyunu', quizEarWhy: 'Hansı səs daha yuxarıdır?', quizRead: 'Not oxuma', quizReadWhy: 'Not vərəqindəki notanı tap.', first: 'Birinci', second: 'İkinci', which: 'Hansı səs daha yuxarıdır?', whichNote: 'Bu hansı notadır?', replay: '🔊 Yenidən dinlə', right: 'Düzdür!', wrong: 'Düz cavab: {n}', quizDone: '{n} sualdan {k} düz cavab',
    // wardrobe, awards, report
    wardrobeHow: 'Ulduz topla, yeni geyimlər aç!', colors: 'Rəng', outfits: 'Geyim', need: '{n} ⭐ lazımdır',
    noStats: 'Hələ çətin nota yoxdur.', tricky: 'Çətin notalar', trickyWhy: 'Ən çox səhv etdiyin notalardan dərs',
    reportFor: 'Valideyn və müəllim üçün. Məlumat yalnız bu cihazdadır.', minutes: 'dəqiqə', active: 'məşq günü', accuracy: 'dəqiqlik', perDay: 'Günlər üzrə məşq (dəqiqə)', lastWeek: 'Keçən həftə', reportEmpty: 'Bu həftə hələ məşq olmayıb.', thisWeek: 'Son 7 gün',
    // own songs
    mySongs: 'Mənim mahnılarım', mySong: 'Mahnım', newSong: 'Yeni mahnı', composer: 'Mahnı yaz', composerHow: 'Hər sıra bir simdir: Sol, Re, Lya, Mi. Notaya toxun, mahnıya əlavə olunsun.', songName: 'Mahnının adı', noteLength: 'Notanın uzunluğu (vurğu)', songEmpty: 'Hələ nota yoxdur', undo: 'Sonuncunu sil', remove: 'sil', save: 'Yadda saxla', saved: 'yadda saxlandı',
    songCode: 'Mahnının kodu', songCodeWhy: 'Kopyalayıb başqasına göndər və ya aldığın kodu bura yapışdır.', songBad: 'Kod düzgün deyil. Nümunə: D4 E4 F#4:2', songLong: 'Mahnı çox uzundur', songsFull: 'Ən çox 20 mahnı saxlamaq olar', songDelete: 'Mahnını sil', songDeleteSure: 'Bu mahnı silinsin?', edit: 'Dəyiş', notesWord: 'nota',
    // tutorial
    tut: [['Salam! Mən Pitçiyəm', 'Məni düymə yox, sənin səsin uçurur. Skripka çal və ya oxu!'], ['Yuxarı nota, yuxarı uçuş', 'İncə səsdə qalxıram, qalın səsdə enirəm. Borunun üstündəki notanı çal, içindən keçim.'], ['Ulduz topla', 'Dəqiq notalar ulduz gətirir. Ulduzlar yeni dərslər və geyimlər açır.']],
    skip: 'Keç', start: 'Başlayaq!',
  },
  en: {
    continue: 'Continue', dailyGoal: "Today's goal", gates: 'gates', days: 'days', goalDone: 'Goal reached!', plan: "Today's practice", planSteps: { tuner: 'Tune', hold: 'Long note', lesson: 'Lesson' }, planDone: "Today's practice is complete. Bravo!", stars: 'stars',
    week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], tools: 'Tools', path: 'Flight path', locked: 'First earn 1 star in “{n}”',
    greet: 'Hi! Your sound makes me fly. Shall we start?', greetBack: 'Good to see you! Ready to fly today?', greetStreak: 'Wow! {n} days without a break!', greetDone: "Today's goal is done. You are a star!",
    tapMe: ['Hold the note long and I fly straighter.', 'If the bow is still hard, pluck the string with your finger.', 'Keep your bow slow and straight.', 'Listen first, then play.', "Mistakes are fine, that's how we learn!", 'No violin nearby? You can sing too.', 'Five minutes a day work wonders.'],
    privacy: 'Microphone audio is processed on this device only. Nothing is recorded or sent.', privacyLink: 'Privacy',
    tuner: 'Tuner', hold: 'Long note', quiz: 'Note quiz', metronome: 'Metronome', bpm: 'beats per minute', wardrobe: 'Outfits', awards: 'Awards', report: 'Weekly report',
    settings: 'Settings', language: 'Language', names: 'Note names', solfege: 'Do Re Mi', letters: 'C D E', level: 'Difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard',
    mode: 'Mode', game: 'Game', practice: 'Practice', practiceWhy: 'In practice the gate waits for you. No hearts lost, no stars given.', listen: 'Hear the note first', tone: 'Note sound in practice', tones: { short: 'Short', long: 'Long', always: 'Non-stop' }, toneWhy: { short: 'The note sounds briefly, then you play.', long: 'The note sounds longer, then you play.', always: 'The note sounds until you pass the gate, so play along. Works best with headphones.' }, toneMuted: '🔇 The note is muted. Pick one to turn it on.', toneSetting: 'Non-stop: the note sounds until you pass the gate. Works best with headphones.', sound: 'Sound effects', hints: 'Note help', board: 'Fingers', staff: 'Staff', changeHint: 'Switch between fingerboard and staff',
    tuning: 'A string pitch (Hz)', anyOctave: 'Any octave', anyOctaveWhy: 'For singers: sing the note in your own range. Keep it off for the violin.', unlockAll: 'All lessons open (for teachers)', on: 'Yes', off: 'No', close: 'Close', recalibrate: '🤫 Measure the room again', recalibrated: 'The room will be measured again in the next game.',
    testReport: 'Test report', testReportWhy: 'Which notes were asked for and what was heard in the latest rounds. The sound itself is never kept. Copy it and send it to the developer.', testReportEmpty: 'Nothing here yet. Play a lesson first.',
    reset: 'Erase progress', resetSure: 'Erase all stars and results? This cannot be undone.', resetYes: 'Yes, erase', cancel: 'No',
    players: 'Players', player: 'Player', playersWhy: 'Every child has their own stars. Names stay on this device.', myName: 'My name', newPlayer: 'New player', nameHint: 'Name', deletePlayer: 'Delete {n}', greetName: 'Hi, {n}! Your sound makes me fly. Shall we start?', greetNameBack: '{n}, good to see you! Ready to fly?',
    transferShort: 'Move data', transfer: 'Move to another device', transferWhy: 'Copy the code and paste it into the second box of this window on the new device.', transferOut: 'My code', transferIn: 'Code from another device', copy: 'Copy', copied: 'Copied', restore: 'Restore (replaces current results)', codeBad: 'This code is not right',
    ready: 'Ready?', micWhy: 'Allow the microphone so the bird can hear you.', micStart: 'Turn on microphone', quiet: 'Shh… stay quiet for 2 seconds', quietWhy: 'Measuring the room noise.',
    noisy: 'It is noisy here', noisyWhy: 'The bird hears you better in a quieter place.', tryAgain: 'Try again', playAnyway: 'Play anyway',
    micDenied: 'Microphone access was blocked. Allow it in settings and try again.', micMissing: 'No microphone was found.', micError: 'Could not open the microphone. Another app may be using it.', micLost: 'The microphone was disconnected.',
    go: "Let's fly!", howto: 'Play or sing the note on the gate.', howtoPractice: 'Practice mode: the gate waits for you, take your time.', melody: '🔊 Hear the tune', stop: '⏹ Stop',
    paused: 'Paused', resume: 'Resume', restart: 'Restart', menu: 'Menu', next: 'Next', pauseBtn: 'Pause', listenBtn: 'Hear the note', muteBtn: 'Mute the note', back: 'Back',
    win: 'Great! You did it!', lose: 'So close! Try again', flightOver: 'What a flight!', practiceDone: 'Practice complete!', score: 'Score', record: 'New record!', cleared: 'Cleared', inTune: 'In tune', weak: 'Practise these notes:', newAward: 'New award!', newReward: 'New outfit unlocked!',
    allFlat: 'Every note is a bit low. Is the violin in tune?', allSharp: 'Every note is a bit high. Is the violin in tune?', playForStars: 'Now for stars!', medals: ['', 'Bronze medal!', 'Silver medal!', 'Gold medal!'], tipSilver: 'Earn 3 stars on medium for a silver medal.', tipGold: 'Earn 3 stars on hard for a gold medal.', tipStars: 'Hold the notes in tune to earn 3 stars.', tipPractice: 'Too hard? Try practice mode.', startPractice: 'Practise',
    higher: '⬆️ a bit higher', lower: '⬇️ a bit lower', great: '✅ Spot on!', silent: "I can't hear you", listening: '👂 Listen…', waiting: "I'm waiting for you…", cents: 'cents', perfect: 'Perfect!', combo: 'in a row',
    string: '{n} string', fingers: ['open string', '1st finger', '2nd finger', '3rd finger', '4th finger'], low: 'low', high: 'high',
    tunerHow: 'Play one string. When the dial turns green, it is in tune.', auto: 'Auto', tighten: '⬆️ Too low: tighten the string a little', loosen: '⬇️ Too high: loosen the string a little', tuned: '✅ In tune!', allTuned: '🎉 Your violin is in tune!', tunerSafe: 'Turn the peg very slowly. Young players: ask a grown-up to help.', playString: 'Hear it', far: 'Very far from this string',
    holdHow: 'Hold the note in tune for {n} seconds and grow the balloon!', holdPick: 'Pick a note', best: 'Best', seconds: 's', holdWin: 'The balloon is flying! 🎈', holdAgain: 'Again', steady: 'Wobble', holdStart: 'Start playing…',
    quizHow: 'No microphone needed.', quizEar: 'Ear game', quizEarWhy: 'Which sound is higher?', quizRead: 'Note reading', quizReadWhy: 'Name the note on the staff.', first: 'First', second: 'Second', which: 'Which sound is higher?', whichNote: 'Which note is this?', replay: '🔊 Hear again', right: 'Correct!', wrong: 'Correct answer: {n}', quizDone: '{k} of {n} correct',
    wardrobeHow: 'Collect stars to unlock new looks!', colors: 'Colour', outfits: 'Outfit', need: '{n} ⭐ needed',
    noStats: 'No tricky notes yet.', tricky: 'Tricky notes', trickyWhy: 'A lesson made of the notes you miss most',
    reportFor: 'For parents and teachers. The data stays on this device.', minutes: 'minutes', active: 'practice days', accuracy: 'accuracy', perDay: 'Practice per day (minutes)', lastWeek: 'Week before', reportEmpty: 'No practice yet this week.', thisWeek: 'Last 7 days',
    mySongs: 'My songs', mySong: 'My song', newSong: 'New song', composer: 'Write a song', composerHow: 'Each row is one string: G, D, A, E. Tap a note to add it to the song.', songName: 'Song name', noteLength: 'Note length (beats)', songEmpty: 'No notes yet', undo: 'Remove the last one', remove: 'remove', save: 'Save', saved: 'saved',
    songCode: 'Song code', songCodeWhy: 'Copy it to share the song, or paste a code you received.', songBad: 'This code is not right. Example: D4 E4 F#4:2', songLong: 'The song is too long', songsFull: 'You can keep up to 20 songs', songDelete: 'Delete song', songDeleteSure: 'Delete this song?', edit: 'Edit', notesWord: 'notes',
    tut: [["Hi! I'm Pitchy", 'No buttons here: your sound makes me fly. Play the violin or sing!'], ['High note, high flight', 'I go up with high sounds and down with low ones. Play the note on the gate and I fly through.'], ['Collect stars', 'Notes in tune earn stars. Stars open new lessons and outfits.']],
    skip: 'Skip', start: "Let's go!",
  },
};
