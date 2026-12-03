import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useUserStore } from '@/store/userStore';

/**
 * Profile photo. The picked image is copied into the app's Documents folder and only the
 * file NAME is stored: iOS changes the absolute path of the app container between updates,
 * so a stored full path would break after the next App Store update.
 * The photo never leaves the device.
 */

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.7,
};

export type PhotoResult = 'saved' | 'cancelled' | 'denied' | 'failed';

/** URI to render the current photo, or null when the user has none. */
export function avatarUri(fileName: string | null): string | null {
  if (!fileName) return null;
  try {
    const file = new File(Paths.document, fileName);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

function deleteQuietly(fileName: string | null) {
  if (!fileName) return;
  try {
    const file = new File(Paths.document, fileName);
    if (file.exists) file.delete();
  } catch {
    // An orphaned file is harmless.
  }
}

async function save(result: ImagePicker.ImagePickerResult): Promise<PhotoResult> {
  if (result.canceled || !result.assets[0]) return 'cancelled';
  try {
    // A new name each time, so the Image cache never shows the previous photo.
    const name = `avatar-${Date.now()}.jpg`;
    await new File(result.assets[0].uri).copy(new File(Paths.document, name));
    const previous = useUserStore.getState().avatarFile;
    useUserStore.getState().setAvatarFile(name);
    deleteQuietly(previous);
    return 'saved';
  } catch {
    return 'failed';
  }
}

/** iOS 14+ photo picker: no photo-library permission prompt is needed. */
export async function pickPhotoFromLibrary(): Promise<PhotoResult> {
  try {
    return await save(await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
  } catch {
    return 'failed';
  }
}

export async function takePhoto(): Promise<PhotoResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
    return await save(await ImagePicker.launchCameraAsync({ ...PICKER_OPTIONS, cameraType: ImagePicker.CameraType.front }));
  } catch {
    return 'failed';
  }
}

export function removePhoto() {
  const previous = useUserStore.getState().avatarFile;
  useUserStore.getState().setAvatarFile(null);
  deleteQuietly(previous);
}
