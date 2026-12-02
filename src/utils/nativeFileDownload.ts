import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Saves/downloads a data URL on web browsers, or writes to Capacitor cache
 * and opens the native Android share/save sheet inside the APK.
 */
export async function saveDataUrlFile(
  dataUrl: string,
  filename: string,
  shareTitle: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const commaIdx = dataUrl.indexOf(',');
    const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: shareTitle,
      files: [saved.uri],
      dialogTitle: shareTitle,
    });
    return;
  }

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
