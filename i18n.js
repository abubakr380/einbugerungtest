const LANGUAGE_KEY = "eintest_language";

// Keep German fallback copy and its English translation together.
const messages = {
  "app.title": ["EinTest – Einbürgerungstest", "EinTest – German citizenship test"],
  "app.description": ["Kostenlos für den Einbürgerungstest üben. Alle Bundesländer, Probeprüfungen, englische Lernhilfe und Wiederholungsplan.", "Study for the German citizenship test for free. Includes all 16 states, mock exams, English study help, and a review schedule."],
  "app.examName": ["Einbürgerungstest", "German citizenship test"],
  "app.homeLink": ["EinTest – Startseite", "EinTest – home"],
  "app.install": ["App installieren", "Install app"],
  "app.installed": ["EinTest wurde installiert.", "EinTest was installed."],
  "app.updateReady": ["Eine neue Version ist bereit.", "An update is ready."],
  "app.update": ["Aktualisieren", "Update"],
  "app.iosHelp": ["Auf dem iPhone kannst du EinTest über „Teilen“ zum Home-Bildschirm hinzufügen.", "On iPhone, use Share to add EinTest to your Home Screen."],
  "app.dismiss": ["Hinweis schließen", "Dismiss tip"],
  "app.independent": ["Unabhängige Lern-App", "Independent study app"],
  "app.officialCatalogue": ["BAMF-Fragenkatalog", "BAMF question catalogue"],
  "app.helpPrivacy": ["Hilfe und Datenschutz", "Help and privacy"],

  "nav.label": ["Hauptnavigation", "Main navigation"],
  "nav.home": ["Heute", "Today"],
  "nav.topics": ["Themen", "Topics"],
  "nav.questions": ["Fragen", "Questions"],
  "nav.progress": ["Fortschritt", "Progress"],
  "nav.settings": ["Einstellungen", "Settings"],
  "common.close": ["Schließen", "Close"],
  "common.cancel": ["Abbrechen", "Cancel"],
  "common.switchLanguage": ["Auf Englisch umstellen", "Switch to German"],
  "common.score": ["{correct} von {total}", "{correct} of {total}"],

  "daily.heading": ["Deine Tagesrunde", "Your daily practice"],
  "daily.start": ["Übung starten", "Start practice"],
  "daily.roundDone": ["Tagesziel erreicht", "Daily goal reached"],
  "daily.nothingDue": ["Aktuell sind keine Fragen fällig.", "No questions are due right now."],
  "daily.review": ["{count} zum Wiederholen", "{count} to review"],
  "daily.new.one": ["{count} neue Frage", "{count} new question"],
  "daily.new.other": ["{count} neue Fragen", "{count} new questions"],
  "daily.goal": ["Tagesziel: {studied} von {goal}", "Daily goal: {studied} of {goal}"],
  "daily.examPast": ["Prüfungstermin vergangen", "Exam date has passed"],
  "daily.examToday": ["Prüfung heute", "Exam today"],
  "daily.daysToExam.one": ["{count} Tag bis zur Prüfung", "{count} day until your exam"],
  "daily.daysToExam.other": ["{count} Tage bis zur Prüfung", "{count} days until your exam"],

  "home.yourProgress": ["Dein Fortschritt", "Your progress"],
  "home.openProgress": ["Fortschritt ansehen", "View progress"],
  "home.lastExam": ["Letzte Probeprüfung", "Latest mock exam"],
  "home.noExam": ["Noch keine Probeprüfung", "No mock exams yet"],
  "home.otherPractice": ["Weitere Übungen", "More ways to practise"],
  "home.examNote": ["33 Fragen · 60 Minuten · auf Deutsch", "33 questions · 60 minutes · in German"],
  "home.allNote": ["310 Fragen in zufälliger Reihenfolge", "310 questions in random order"],
  "home.questionsLeft.one": ["{count} Frage verbleibt", "{count} question remaining"],
  "home.questionsLeft.other": ["{count} Fragen verbleiben", "{count} questions remaining"],
  "home.examInfo": ["So läuft die Prüfung ab", "How the exam works"],
  "home.examRegion": ["30 allgemeine Fragen und 3 Fragen für {state}.", "30 general questions and 3 questions for {state}."],
  "home.examPass": ["Mit 17 richtigen Antworten bestehst du. Die Lösungen siehst du nach der Abgabe.", "You need 17 correct answers to pass. Answers are shown after you submit."],

  "mode.all": ["Alle Fragen", "All questions"],
  "mode.exam": ["Probeprüfung", "Mock exam"],
  "mode.guided": ["Geführte Probeprüfung", "Guided mock exam"],
  "mode.daily": ["Tagesrunde", "Daily practice"],
  "mode.mistakes": ["Fehler wiederholen", "Review mistakes"],
  "mode.unmastered": ["Noch nicht gemeistert", "Not yet mastered"],
  "mode.noMistakes": ["Hier erscheinen Fragen, die du falsch beantwortet hast.", "Questions you get wrong appear here."],
  "mode.noOpen": ["In dieser Übung gibt es gerade keine offenen Fragen.", "There are no questions left in this practice mode."],

  "topics.filter": ["Fragen je Thema", "Questions by topic"],
  "topics.onlyOpen": ["Nur offene Fragen", "Unmastered only"],
  "topics.regional": ["Landesspezifische Fragen", "State-specific questions"],
  "topics.masteryHelp": ["Eine Frage gilt nach drei fälligen richtigen Wiederholungen als gemeistert.", "A question is mastered after three correct reviews on or after their due dates."],
  "topics.mastered": ["{mastered} von {total} Fragen gemeistert · {percent} %", "{mastered} of {total} questions mastered · {percent}%"],
  "topics.detail": ["{mastered} von {total} gemeistert", "{mastered} of {total} mastered"],
  "category.History": ["Geschichte", "History"],
  "category.Geography": ["Geografie", "Geography"],
  "category.Law": ["Recht", "Law"],
  "category.State": ["Staat", "Government"],
  "category.Democracy & Politics": ["Demokratie & Politik", "Democracy & politics"],
  "category.Rights & Freedoms": ["Rechte & Freiheiten", "Rights & freedoms"],
  "category.Constitution": ["Grundgesetz", "Constitution"],
  "category.Federal System": ["Föderales System", "Federal system"],
  "category.Elections": ["Wahlen", "Elections"],
  "category.Education & Religion": ["Bildung & Religion", "Education & religion"],
  "category.Economy & Employment": ["Wirtschaft & Arbeit", "Economy & employment"],
  "category.Others": ["Sonstiges", "Other topics"],
  "category.History & Geography": ["Geschichte & Geografie", "History & geography"],
  "category.Law & Governance": ["Recht & Staat", "Law & government"],

  "catalogue.title": ["Fragenkatalog", "Question bank"],
  "catalogue.search": ["Suche auf Deutsch oder Englisch", "Search in German or English"],
  "catalogue.placeholder": ["Begriff oder Fragennummer", "Keyword or question number"],
  "catalogue.topic": ["Thema", "Topic"],
  "catalogue.allTopics": ["Alle Themen", "All topics"],
  "catalogue.status": ["Lernstand", "Study status"],
  "catalogue.due": ["Heute fällig", "Due today"],
  "catalogue.new": ["Unbeantwortet", "Unanswered"],
  "catalogue.weak": ["Falsch beantwortet", "Answered incorrectly"],
  "catalogue.more": ["Weitere Fragen anzeigen", "Show more questions"],
  "catalogue.glossary": ["Glossar", "Glossary"],
  "catalogue.empty": ["Keine passenden Fragen gefunden.", "No matching questions."],
  "questions.one": ["{count} Frage", "{count} question"],
  "questions.other": ["{count} Fragen", "{count} questions"],

  "progress.mastery": ["Fragen gemeistert", "Questions mastered"],
  "progress.mastered": ["Gemeistert", "Mastered"],
  "progress.answered": ["Beantwortet", "Answered"],
  "progress.accuracy": ["Genauigkeit", "Accuracy"],
  "progress.streak": ["Richtige Antworten in Folge", "Correct answer streak"],
  "progress.current": ["Aktuell", "Current"],
  "progress.best": ["Rekord", "Best"],
  "progress.studyDays.one": ["{count} Lerntag in Folge", "{count} study day in a row"],
  "progress.studyDays.other": ["{count} Lerntage in Folge", "{count} study days in a row"],
  "progress.examHistory": ["Probeprüfungen", "Mock exams"],
  "progress.attempts.one": ["{count} Versuch", "{count} attempt"],
  "progress.attempts.other": ["{count} Versuche", "{count} attempts"],
  "progress.noHistory": ["Noch keine Probeprüfung abgeschlossen.", "You haven't completed a mock exam yet."],
  "progress.examScore": ["{correct} von {total} richtig", "{correct} of {total} correct"],
  "progress.examMode": ["Prüfungsmodus", "Exam mode"],
  "progress.guidedMode": ["Geführte Übung", "Guided practice"],
  "progress.passed": ["Bestanden", "Passed"],
  "progress.failed": ["Nicht bestanden", "Did not pass"],
  "progress.byTopic": ["Fortschritt je Thema", "Progress by topic"],

  "settings.general": ["Allgemein", "General"],
  "settings.language": ["Sprache", "Language"],
  "settings.state": ["Bundesland", "Federal state"],
  "settings.chooseState": ["Bundesland auswählen", "Choose federal state"],
  "settings.plan": ["Lernplan", "Study plan"],
  "settings.examDate": ["Prüfungstermin", "Exam date"],
  "settings.dailyGoal": ["Fragen pro Tag", "Questions per day"],
  "settings.savePlan": ["Lernplan speichern", "Save study plan"],
  "settings.planSaved": ["Lernplan gespeichert.", "Study plan saved."],
  "settings.reminderTime": ["Erinnerungszeit", "Reminder time"],
  "settings.saveReminder": ["Erinnerung speichern", "Save reminder"],
  "settings.disableReminder": ["Erinnerung ausschalten", "Turn off reminder"],
  "settings.reminderSaved": ["Erinnerung gespeichert.", "Reminder saved."],
  "settings.reminderOff": ["Erinnerung ausgeschaltet.", "Reminder turned off."],
  "settings.notificationsOff": ["Benachrichtigungen sind in den Geräteeinstellungen deaktiviert.", "Notifications are disabled in your device settings."],
  "settings.reminderTitle": ["Heute für den Einbürgerungstest üben", "Practise for the citizenship test today"],
  "settings.reminderBody": ["Öffne deinen EinTest-Lernplan.", "Open your EinTest study plan."],
  "settings.help": ["Hilfe", "Help"],
  "settings.reset": ["Fortschritt zurücksetzen", "Reset progress"],
  "settings.confirmReset": ["Fortschritt zurücksetzen?", "Reset progress?"],
  "settings.resetDetail": ["Lernfortschritt, Lesezeichen und Prüfungsergebnisse werden zurückgesetzt. Ein verbundenes Cloud-Profil übernimmt die Änderung.", "This resets progress, bookmarks, and exam results. A connected cloud profile will sync the reset."],
  "settings.resetAction": ["Zurücksetzen", "Reset"],
  "settings.resetDone": ["Fortschritt zurückgesetzt. Ein vorhandenes Migrationsbackup bleibt erhalten.", "Progress reset. Any backup created during migration has been kept."],

  "profile.openSettings": ["Lernprofil und Sicherungen", "Study profile and backups"],
  "profile.title": ["Dein Lernprofil", "Your study profile"],
  "profile.localProfile": ["Lokales Lernprofil", "Local study profile"],
  "profile.local": ["Lokal auf diesem Gerät", "On this device"],
  "profile.localLegacy": ["Bisheriges Profil auf diesem Gerät · {name}", "Previous profile on this device · {name}"],
  "profile.guest": ["Gast", "Guest"],
  "profile.open": ["Profil öffnen", "Open profile"],
  "profile.opened": ["Lokales Lernprofil geöffnet.", "Local study profile opened."],
  "profile.private": ["Privates Cloud-Profil", "Private cloud profile"],
  "profile.makePrivate": ["Privates Cloud-Profil erstellen", "Create a private cloud profile"],
  "profile.displayName": ["Anzeigename (optional)", "Display name (optional)"],
  "profile.includeLocal": ["Lokalen Lernfortschritt übernehmen", "Include progress from this device"],
  "profile.create": ["Cloud-Profil erstellen", "Create cloud profile"],
  "profile.join": ["Mit einem Profil verbinden", "Connect to a profile"],
  "profile.pairingInput": ["Verbindungs- oder Wiederherstellungscode", "Pairing or recovery code"],
  "profile.pair": ["Gerät verbinden", "Connect device"],
  "profile.pairOther": ["Weiteres Gerät verbinden", "Connect another device"],
  "profile.connected": ["Gerät verbunden.", "Device connected."],
  "profile.pairingGuide": ["Gib den Code auf dem zweiten Gerät unter Lernprofil ein. Er gilt fünf Minuten und kann einmal verwendet werden.", "Enter this code in the study profile on the other device. It's valid for five minutes and can be used once."],
  "profile.code": ["Code", "Code"],
  "profile.recovery": ["Wiederherstellungscode", "Recovery code"],
  "profile.recoveryGuide": ["Bewahre diesen Code privat auf. Er verbindet ein neues Gerät, falls du keinen Zugriff mehr auf das alte hast.", "Keep this code private. It lets you connect a new device if you lose access to the old one."],
  "profile.copy": ["Kopieren", "Copy"],
  "profile.copied": ["Code kopiert.", "Code copied."],
  "profile.copyManual": ["Der Code ist markiert und kann manuell kopiert werden.", "The code is selected. You can copy it manually."],
  "profile.refreshLegacy": ["Früheren Cloud-Stand übernehmen", "Import previous cloud progress"],
  "profile.legacyRefreshed": ["Früherer Cloud-Stand übernommen.", "Previous cloud progress imported."],
  "profile.devices": ["Verbundene Geräte", "Connected devices"],
  "profile.manageDevices": ["Geräte verwalten", "Manage devices"],
  "profile.thisDevice": ["Dieses Gerät", "This device"],
  "profile.connectedSince": ["Verbunden am {date}", "Connected on {date}"],
  "profile.revoke": ["Trennen", "Disconnect"],
  "profile.syncNow": ["Jetzt synchronisieren", "Sync now"],
  "profile.disconnect": ["Nur lokal üben", "Study on this device only"],
  "profile.delete": ["Cloud-Profil löschen", "Delete cloud profile"],
  "profile.confirmDelete": ["Cloud-Profil löschen?", "Delete cloud profile?"],
  "profile.deleteDetail": ["Die gespeicherten Lerndaten und Geräteverbindungen dieses Cloud-Profils werden endgültig gelöscht.", "This permanently deletes the cloud profile's progress and device connections."],
  "profile.deleted": ["Cloud-Profil gelöscht.", "Cloud profile deleted."],
  "profile.localDeleted": ["Lokale Kopie gelöscht. Die Cloud-Verbindung war bereits getrennt.", "Local copy deleted. This device was already disconnected from the cloud."],
  "profile.export": ["Sicherung exportieren", "Export backup"],
  "profile.backupName": ["eintest-fortschritt", "eintest-progress"],
  "profile.shareTitle": ["EinTest-Sicherung", "EinTest backup"],
  "profile.restore": ["Sicherung öffnen", "Open backup"],
  "profile.confirmRestore": ["Sicherung übernehmen?", "Import backup?"],
  "profile.restoreDetail": ["Die Datei enthält {answers} Antworten, {exams} Probeprüfungen und {bookmarks} Lesezeichen. Ihre Daten werden mit diesem Lernprofil zusammengeführt.", "This file contains {answers} answers, {exams} mock exams, and {bookmarks} bookmarks. Its data will be merged into this study profile."],
  "profile.restoreAction": ["Übernehmen", "Import"],
  "profile.restored": ["Sicherung übernommen.", "Backup imported."],

  "sync.local": ["Nur auf diesem Gerät gespeichert", "Saved on this device only"],
  "sync.pending": ["Änderungen warten auf Synchronisierung", "Changes waiting to sync"],
  "sync.syncing": ["Wird synchronisiert …", "Syncing…"],
  "sync.synced": ["Mit der Cloud synchronisiert", "Synced to the cloud"],
  "sync.error": ["Offline · Änderungen bleiben lokal gespeichert", "Offline · changes are saved on this device"],
  "sync.disconnected": ["Dieses Gerät ist nicht mehr mit der Cloud verbunden.", "This device is disconnected from the cloud."],

  "study.listen": ["Vorlesen", "Read aloud"],
  "study.bookmark": ["Merken", "Bookmark"],
  "study.saved": ["Gemerkt", "Bookmarked"],
  "study.bookmarkLabel": ["Frage {number} merken", "Bookmark question {number}"],
  "study.showEnglish": ["Englisch anzeigen", "Show English"],
  "study.hideEnglish": ["Englisch ausblenden", "Hide English"],
  "study.englishTranslation": ["Englische Übersetzung", "English translation"],
  "study.source": ["Quelle", "Source"],
  "study.report": ["Fehler melden", "Report an issue"],
  "study.reportSubject": ["Fragenhinweis · {number}", "Question report · {number}"],
  "study.reportBody": ["App-ID: {id}\nBAMF-Nummer: {number}\nKatalog: {version}\n\nHinweis:\n", "App ID: {id}\nBAMF number: {number}\nCatalogue: {version}\n\nIssue:\n"],
  "study.correct": ["Richtig", "Correct"],
  "study.incorrect": ["Falsch", "Incorrect"],
  "study.feedbackCorrect": ["Richtig beantwortet", "Correct answer"],
  "study.feedbackWrong": ["Leider nicht richtig", "Incorrect answer"],
  "study.noVoice": ["Auf diesem Gerät ist keine deutsche Vorlesestimme verfügbar.", "No German voice is available on this device."],
  "study.voiceFailed": ["Vorlesen ist auf diesem Gerät gerade nicht verfügbar.", "Read aloud is currently unavailable."],

  "quiz.exit": ["Runde verlassen", "Leave session"],
  "quiz.confirmExit": ["Runde verlassen?", "Leave this session?"],
  "quiz.leaveAction": ["Verlassen", "Leave"],
  "quiz.leavePractice": ["Deine Übungsantworten bleiben im Lernfortschritt.", "Your practice answers will stay in your study progress."],
  "quiz.leaveExam": ["Diese Probeprüfung wird verworfen.", "This mock exam will be discarded."],
  "quiz.restored": ["Deine letzte Runde wurde wiederhergestellt.", "Your previous session was restored."],
  "quiz.question": ["Frage {number}", "Question {number}"],
  "quiz.timeLeft": ["Verbleibende Zeit", "Time remaining"],
  "quiz.answers": ["Antwortmöglichkeiten", "Answer choices"],
  "quiz.previous": ["Zurück", "Back"],
  "quiz.next": ["Weiter", "Next"],

  "exam.overview": ["Fragenübersicht", "Question overview"],
  "exam.overviewCount": ["Übersicht · {answered} von {total} beantwortet", "Overview · {answered} of {total} answered"],
  "exam.item": ["Frage {number}, {status}{marked}", "Question {number}, {status}{marked}"],
  "exam.answered": ["beantwortet", "answered"],
  "exam.open": ["offen", "unanswered"],
  "exam.marked": [", markiert", ", flagged"],
  "exam.flag": ["Frage markieren", "Flag question"],
  "exam.unflag": ["Markierung entfernen", "Remove flag"],
  "exam.submit": ["Prüfung abgeben", "Submit exam"],
  "exam.submitAction": ["Abgeben", "Submit"],
  "exam.confirmSubmit": ["Prüfung abgeben?", "Submit exam?"],
  "exam.submitDetail": ["{open} unbeantwortet · {marked} markiert. Danach siehst du die Auswertung.", "{open} unanswered · {marked} flagged. Your results appear after you submit."],
  "exam.saveResult": ["Ergebnis speichern", "Save result"],
  "exam.timedOut": ["Die Prüfungszeit ist abgelaufen.", "Time is up."],

  "results.title": ["Auswertung", "Results"],
  "results.practice": ["Übung abgeschlossen", "Practice complete"],
  "results.show": ["Auswertung", "See results"],
  "results.close": ["Ergebnis schließen", "Close results"],
  "results.correct": ["Fragen richtig beantwortet", "Questions answered correctly"],
  "results.passNote": ["17 richtige Antworten zum Bestehen", "17 correct answers needed to pass"],
  "results.byTopic": ["Nach Themenbereich", "By topic"],
  "results.wrong": ["Falsche Antworten", "Incorrect answers"],
  "results.noWrong": ["Keine falschen Antworten.", "No incorrect answers."],
  "results.unanswered": ["Unbeantwortete Fragen", "Unanswered questions"],
  "results.reviewCorrect": ["Richtige Antworten und Erklärungen", "Correct answers and explanations"],
  "results.yourAnswer": ["Deine Antwort", "Your answer"],
  "results.correctAnswer": ["Richtige Antwort", "Correct answer"],
  "results.noAnswer": ["Nicht beantwortet", "Unanswered"],
  "results.retry": ["Noch einmal", "Try again"],
  "results.home": ["Zur Startseite", "Back to Today"],

  "support.title": ["Hilfe zu EinTest", "EinTest help"],
  "support.back": ["Zurück zu EinTest", "Back to EinTest"],
  "support.practice": ["Üben und Probeprüfung", "Practice and mock exams"],
  "support.practiceText": ["Wähle dein Bundesland. In der Probeprüfung hast du 60 Minuten für 33 Fragen. Die Lösungen erscheinen nach der Abgabe. Zum Üben kannst du englische Übersetzungen einschalten.", "Choose your federal state. The mock exam gives you 60 minutes to answer 33 questions. Answers appear after you submit. You can turn on English translations during practice."],
  "support.transfer": ["Fortschritt übertragen", "Transfer your progress"],
  "support.transferText": ["Öffne unter Einstellungen dein Lernprofil. Exportiere eine Sicherung und öffne sie auf dem zweiten Gerät. Mit einem privaten Cloud-Profil kann ein zweites Gerät auch per Verbindungscode synchronisieren.", "Open your study profile in Settings. Export a backup and open it on your other device. You can also sync a second device using a pairing code from a private cloud profile."],
  "support.reportText": ["Die Option „Fehler melden“ unter einer Erklärung übernimmt die Fragennummer in einen Entwurf. Teile im öffentlichen Fehlertracker keine Verbindungs- oder Wiederherstellungscodes.", "The Report an issue link below an explanation adds the question number to a draft. Keep pairing and recovery codes private when using the public issue tracker."],
  "support.issueTracker": ["Öffentlicher Fehlertracker", "Public issue tracker"],
  "support.official": ["Amtliche Informationen", "Official information"],
  "support.officialText": ["EinTest ist eine unabhängige Lern-App. Anmeldung und Durchführung liegen bei den zuständigen Prüfstellen.", "EinTest is an independent study app. The relevant test centres handle registration and administer the exam."],
  "support.bamf": ["BAMF zum Einbürgerungstest", "BAMF information about the citizenship test"],
  "support.credits": ["Quellen und Bildnachweise", "Sources and image credits"],

  "privacy.title": ["Datenschutz und Löschung", "Privacy and data deletion"],
  "privacy.local": ["Lokales Üben", "Studying on this device"],
  "privacy.localText": ["EinTest speichert Lernstand, Ergebnisse, Lesezeichen und Einstellungen im Browser oder auf dem Gerät. Die App verwendet keine Werbung, Analyse-SDKs oder Tracking-Cookies. Beim Aufruf der Web-App wird die Seite von GitHub Pages bereitgestellt.", "EinTest stores progress, results, bookmarks, and settings in your browser or on your device. The app uses no advertising, analytics SDKs, or tracking cookies. GitHub Pages serves the web app."],
  "privacy.cloud": ["Optionales Cloud-Profil", "Optional cloud profile"],
  "privacy.cloudText": ["Wenn du ein Cloud-Profil erstellst, übermittelt EinTest deinen Lernstand und die von dir gewählten Einstellungen an den Synchronisierungsdienst bei Cloudflare. Gespeichert werden auch dein optionaler Anzeigename, zufällige Gerätekennungen und Prüfsummen der Zugangscodes. EinTest fragt weder eine E-Mail-Adresse noch deinen vollständigen Namen ab. Der private Wiederherstellungscode wird bei der Erstellung einmal angezeigt. Bewahre ihn sicher auf.", "If you create a cloud profile, EinTest sends your progress and the settings you choose to the Cloudflare sync service. It also stores your optional display name, random device identifiers, and hashes of access codes. EinTest does not ask for your email address or full name. Your private recovery code is shown once when you create the profile. Keep it somewhere safe."],
  "privacy.delete": ["Cloud-Profil im Browser löschen", "Delete a cloud profile in your browser"],
  "privacy.deleteText": ["Öffne die Einstellungen in der Web-App. Verbinde den Browser bei Bedarf mit deinem Wiederherstellungscode. Wähle im Lernprofil „Cloud-Profil löschen“ und bestätige. Dadurch werden der synchronisierte Lernstand und die Verbindungen aus dem aktiven Cloud-Speicher entfernt. Offline-Kopien auf anderen Geräten und exportierte Dateien verwaltest du auf diesen Geräten selbst.", "Open Settings in the web app. Connect the browser with your recovery code if needed. In your study profile, choose Delete cloud profile and confirm. This removes synced progress and device connections from active cloud storage. Manage offline copies and exported files on the devices where they are stored."],
  "privacy.openSettings": ["Einstellungen in der Web-App öffnen", "Open Settings in the web app"],
  "privacy.resetText": ["Für lokale Lerndaten gibt es unter „Einstellungen“ die Funktion „Fortschritt zurücksetzen“. Browser- oder App-Daten kannst du zusätzlich in den Systemeinstellungen entfernen.", "To clear local study data, choose Reset progress in Settings. You can also remove browser or app data through your device settings."],

  "error.generic": ["Das hat nicht geklappt. Versuch es noch einmal.", "Something went wrong. Please try again."],
  "error.storage": ["Speichern auf diesem Gerät fehlgeschlagen. Exportiere eine Sicherung.", "Could not save on this device. Export a backup."],
  "error.profileUnavailable": ["Dieses Profil ist auf diesem Gerät nicht verfügbar.", "This profile is unavailable on this device."],
  "error.profileChanged": ["Das Lernprofil wurde gewechselt.", "The study profile has changed."],
  "error.progressReset": ["Der Fortschritt wurde zurückgesetzt. Starte eine neue Runde.", "Progress was reset. Start a new session."],
  "error.backupOtherProfile": ["Diese Sicherung gehört zu einem anderen Cloud-Profil.", "This backup belongs to a different cloud profile."],
  "error.backupOpenEmpty": ["Öffne diese Sicherung in einem leeren lokalen Profil oder im zugehörigen Cloud-Profil.", "Open this backup in an empty local profile or in its original cloud profile."],
  "error.backupGeneration": ["Die Sicherung stammt aus einer anderen Fortschrittsgeneration.", "This backup was made before or after a progress reset and can't be merged here."],
  "error.backupProfileChanged": ["Das Lernprofil wurde seit der Vorschau geändert.", "The study profile has changed since you previewed the backup."],
  "error.backupCannotMerge": ["Diese Sicherung kann nicht mit dem aktuellen Fortschritt zusammengeführt werden.", "This backup can't be merged with your current progress."],
  "error.syncUnavailable": ["Synchronisierung ist noch nicht eingerichtet.", "Sync has not been configured."],
  "error.checkInput": ["Bitte prüfe deine Eingabe.", "Check your input and try again."],
  "error.invalidCode": ["Der Code ist ungültig oder das Gerät wurde getrennt.", "The code is invalid or this device was disconnected."],
  "error.serviceUnavailable": ["Dieser Dienst ist noch nicht verfügbar.", "This service is currently unavailable."],
  "error.profileTooLarge": ["Das Profil ist zu groß. Exportiere bitte eine Sicherung.", "The profile is too large. Export a backup."],
  "error.connection": ["Verbindung fehlgeschlagen. Dein Fortschritt bleibt lokal.", "Couldn't connect. Your progress stays on this device."],
  "error.disconnectNew": ["Trenne dieses Gerät vor dem Wechsel zu einem neuen Profil.", "Disconnect this device before creating a new profile."],
  "error.disconnectOther": ["Trenne dieses Gerät vor dem Wechsel zu einem anderen Profil.", "Disconnect this device before switching to another profile."],
  "error.backupTooLarge": ["Die Sicherungsdatei ist zu groß.", "The backup file is too large."],
  "error.invalidBackup": ["Die Datei enthält keine gültige JSON-Sicherung.", "The file doesn't contain a valid JSON backup."],
  "error.invalidFormat": ["Ungültiges Fortschrittsformat.", "Invalid progress format."],
  "error.invalidEntry": ["Ungültiger Fortschrittseintrag.", "Invalid progress entry."],
  "error.cannotReadLocal": ["Lokale Daten konnten nicht gelesen werden. Das Original bleibt erhalten.", "Local data could not be read. The original data was kept."],
  "quiz.imageAlt": ["Abbildung mit nummerierten Antwortmöglichkeiten.", "Image showing numbered answer choices."]
};

const errorKeys = new Map(Object.entries(messages)
  .filter(([key]) => key.startsWith("error."))
  .map(([key, [german]]) => [german, key]));

function storedLanguage() {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(LANGUAGE_KEY); }
  catch { return null; }
}

export let language = storedLanguage() === "en" ? "en" : "de";
export const locale = () => language === "en" ? "en-GB" : "de-DE";

export function t(key, values = {}) {
  const pair = messages[key];
  const text = pair ? pair[language === "en" ? 1 : 0] : key;
  return text.replace(/\{(\w+)\}/g, (placeholder, name) => values[name] ?? placeholder);
}

export function plural(key, count) {
  return t(`${key}.${count === 1 ? "one" : "other"}`, { count });
}

export function errorText(error, fallback = "error.generic") {
  const key = errorKeys.get(error?.message ?? error);
  if (key) return t(key);
  if (error?.name === "AbortError" || error instanceof TypeError) return t("error.connection");
  if (error?.name === "QuotaExceededError" || error?.name === "SecurityError") return t("error.storage");
  return t(fallback);
}

function localizeDocument() {
  document.documentElement.lang = language;
  const attributes = [
    ["data-i18n", null],
    ["data-i18n-label", "aria-label"],
    ["data-i18n-placeholder", "placeholder"],
    ["data-i18n-content", "content"]
  ];
  for (const [marker, attribute] of attributes) {
    for (const element of document.querySelectorAll(`[${marker}]`)) {
      const copy = t(element.getAttribute(marker));
      if (attribute) element.setAttribute(attribute, copy);
      else element.textContent = copy;
    }
  }
  for (const select of document.querySelectorAll("[data-language-select]")) select.value = language;
  for (const button of document.querySelectorAll("[data-language-switch]")) {
    const next = language === "de" ? "en" : "de";
    const label = button.querySelector("span");
    label.lang = next;
    label.textContent = next === "en" ? "English" : "Deutsch";
    button.title = t("common.switchLanguage");
    button.setAttribute("aria-label", t("common.switchLanguage"));
  }
}

export function bindLanguage(onChange = () => {}) {
  function choose(next) {
    if ((next !== "de" && next !== "en") || next === language) return;
    language = next;
    try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* The current page can still switch languages. */ }
    localizeDocument();
    onChange();
  }

  localizeDocument();
  for (const button of document.querySelectorAll("[data-language-switch]")) {
    button.addEventListener("click", () => choose(language === "de" ? "en" : "de"));
  }
  for (const select of document.querySelectorAll("[data-language-select]")) {
    select.addEventListener("change", () => choose(select.value));
  }
  // Support and privacy pages can change the preference before the user returns with Back.
  window.addEventListener("pageshow", () => choose(storedLanguage()));
}
