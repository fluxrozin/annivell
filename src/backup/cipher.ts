import { requireNativeModule } from 'expo';

import type { Cipher } from './sealed.ts';

const native = () => requireNativeModule<Cipher>('PassphraseCipher');

/** iOS 標準の暗号（modules/passphrase-cipher）。使うときに読み、読めなくてもほかの画面を巻き込まない。 */
export const deviceCipher: Cipher = {
  randomBytes: (length) => native().randomBytes(length),
  deriveKey: async (...args) => native().deriveKey(...args),
  seal: async (...args) => native().seal(...args),
  open: async (...args) => native().open(...args),
};
