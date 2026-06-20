import { Menu } from '@/types';
import { db } from '../firebase';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { createNotification } from './attendance';
import { getStorageData, setStorageData, MOCK_MENU_TEMPLATE } from './data';

export const getMenus = async (): Promise<Menu[]> => {
  if (!db) {
    return getStorageData<Menu[]>('menus', [MOCK_MENU_TEMPLATE]);
  }
  try {
    const snap = await getDocs(collection(db, 'menus'));
    const list = snap.docs.map(d => d.data() as Menu);
    // Sync local storage
    setStorageData('menus', list);
    return list;
  } catch (e) {
    console.warn('Error fetching menus:', e);
    return getStorageData<Menu[]>('menus', [MOCK_MENU_TEMPLATE]);
  }
};

export const saveMenu = async (menu: Menu): Promise<void> => {
  if (!db) {
    const existing = getStorageData<Menu[]>('menus', [MOCK_MENU_TEMPLATE]);
    const idx = existing.findIndex(m => m.id === menu.id);
    if (idx >= 0) {
      existing[idx] = menu;
    } else {
      existing.push(menu);
    }
    setStorageData('menus', existing);
    
    if (menu.published) {
      await createNotification(
        'Weekly Menu Published',
        `A new weekly menu starting ${menu.weekStartingDate} has been published by the Kitchen Manager. Check it out!`,
        ['admin', 'facilitator', 'security_officer']
      );
    }
    return;
  }

  await setDoc(doc(db, 'menus', menu.id), menu);
  
  // Sync local storage
  const existing = getStorageData<Menu[]>('menus', []);
  const idx = existing.findIndex(m => m.id === menu.id);
  if (idx >= 0) {
    existing[idx] = menu;
  } else {
    existing.push(menu);
  }
  setStorageData('menus', existing);
  
  if (menu.published) {
    await createNotification(
      'Weekly Menu Published',
      `A new weekly menu starting ${menu.weekStartingDate} has been published by the Kitchen Manager. Check it out!`,
      ['admin', 'facilitator', 'security_officer']
    );
  }
};
