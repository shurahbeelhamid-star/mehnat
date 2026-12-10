// Full legal texts. The English text is the official version.
export const LEGAL_DATE = '10 December 2026';

type Doc = { title: string; sections: { h: string; p: string }[] };

export const LEGAL: Record<'privacy' | 'terms', Doc> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        h: 'Summary',
        p: 'Mehnat is a study planner made by DataPips. It has no account, no ads, no analytics and no tracking. The app does not have permission to use the internet, so it cannot send your data anywhere. Everything you enter stays on your phone.',
      },
      {
        h: 'Information stored on your phone',
        p: 'Mehnat stores the subjects you add, your timetable, your study time, your flashcards and how you answered them, your quiz questions, answers, points and badges, your exams and topics, your reminder times and your app settings (such as language and theme). This information is saved only in the app’s private storage on your device. DataPips does not receive, see or store any of it.',
      },
      {
        h: 'Information we collect',
        p: 'We do not collect any personal information. We do not collect your name, email, location, contacts, photos, device identifiers or usage data. Mehnat contains no advertising or analytics tools.',
      },
      {
        h: 'Reminders',
        p: 'Reminders for classes, flashcards, study time, exams and the focus timer are local notifications that your phone schedules and shows by itself. No server is involved. You can turn them off at any time in Mehnat or in your phone settings.',
      },
      {
        h: 'Backups',
        p: 'If you choose “Save backup file”, Mehnat creates a file with your data and opens your phone’s share menu. You decide where that file goes (for example Google Drive, email or WhatsApp), and that service’s own privacy policy applies to it. If you choose a folder for the weekly backup file, Mehnat saves a backup file in that folder on your phone once a week and keeps only the newest few; you can stop this at any time. Study reports (PDF) are made on your phone and shared only where you choose. If Android backup is turned on in your phone settings, Android may also back up Mehnat’s data to your own Google account. This is handled by Google under Google’s privacy policy; DataPips cannot access it.',
      },
      {
        h: 'Deleting your data',
        p: 'You can delete everything at any time with Settings → Delete all data. Uninstalling the app also removes all of its data from your phone.',
      },
      {
        h: 'Children',
        p: 'Mehnat is meant for people aged 13 and over. Because we collect no personal information, we do not knowingly collect information from anyone, including children.',
      },
      {
        h: 'Changes to this policy',
        p: 'If this policy changes, the new version will be shown in the app and on our website with a new date.',
      },
      {
        h: 'Contact',
        p: 'DataPips · datapips.app@gmail.com · datapips.net',
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      {
        h: 'Using Mehnat',
        p: 'Mehnat is a free app that helps you plan your studies with a timetable, a focus timer, flashcards and exam countdowns. You may use it for your own personal purposes.',
      },
      {
        h: 'Your content',
        p: 'The subjects, flashcards, topics and notes you write are yours. Please do not use Mehnat to store anything you are not allowed to copy.',
      },
      {
        h: 'Your data',
        p: 'Your data stays on your phone. You are responsible for keeping a backup if you want to move to a new phone or protect against loss. DataPips cannot recover data that was deleted or lost with a device.',
      },
      {
        h: 'No warranty',
        p: 'Mehnat is provided “as is”, without warranties of any kind. We work hard to make the timer, reminders and statistics reliable, but we cannot guarantee that the app will always be free of errors or that every notification will arrive on time, because phones may limit background activity. Mehnat helps you study; it does not promise any exam result.',
      },
      {
        h: 'Limitation of liability',
        p: 'To the extent allowed by law, DataPips is not liable for any loss or damage arising from the use of Mehnat.',
      },
      {
        h: 'Changes',
        p: 'We may update the app and these terms. The latest version is always available in the app.',
      },
      {
        h: 'Contact',
        p: 'DataPips · datapips.app@gmail.com · datapips.net',
      },
    ],
  },
};
