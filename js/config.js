// Settings. The client id is public by design (Google OAuth web client, no secret).
export const CLIENT_ID = '181624984633-ljorra3q0duqk2j3elm2jnh64ve88ql0.apps.googleusercontent.com';
export const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DB = 'kolong-saju';       // IndexedDB on this device
export const FOLDER = '코롱이 사주';     // Drive folder

// profiles: {name, date:'YYYY-MM-DD', time:'HH:MM' or ''} by key ('me' now; others later for 궁합). One file.
export const COLLECTIONS = [{ name: 'profiles', re: /^profiles$/, fileOf: () => 'profiles' }];

const SPRITES = ['front', 'main', 'main-hearts', 'love', 'curious', 'tired', 'lying', 'default', 'surprised'];
export const SP = Object.fromEntries(SPRITES.map(n => [n, `sprites/${n}.webp`]));
