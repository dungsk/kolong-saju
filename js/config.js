// Settings. The client id is public by design (Google OAuth web client, no secret).
export const CLIENT_ID = '181624984633-ljorra3q0duqk2j3elm2jnh64ve88ql0.apps.googleusercontent.com';
export const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DB = 'kolong-saju';       // IndexedDB on this device
export const FOLDER = '코롱이 사주';     // Drive folder

// profiles by key 'me' | 'p2' | 'p3': {name, cal, date (solar), ldate, leap, time, sex, fix} (see reading.js birthOf). One file.
export const COLLECTIONS = [{ name: 'profiles', re: /^profiles$/, fileOf: () => 'profiles' }];

const SPRITES = ['front', 'main', 'main-hearts', 'love', 'curious', 'tired', 'lying', 'default', 'surprised'];
export const SP = Object.fromEntries(SPRITES.map(n => [n, `sprites/${n}.webp`]));
