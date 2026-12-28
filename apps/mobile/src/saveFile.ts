// ADR-326: writes one new file into a folder the person chooses (a rendered picture, an edited model). Never
// overwrites: a taken name gets a number.
import { Directory, File } from 'expo-file-system';

/** The written file's name, '' when the folder does not say it; null when the person cancels. */
export async function saveFile(
  name: string,
  bytes: Uint8Array,
  mime: string,
): Promise<string | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (e) {
    // Both platforms reject a cancelled picker with a message that says so.
    if (e instanceof Error && /cancell?ed/i.test(e.message)) return null;
    throw e;
  }
  const dot = name.lastIndexOf('.');
  let wanted = name;
  let file: File | undefined;
  for (let n = 2; !file; n++) {
    try {
      file = folder.createFile(wanted, mime);
    } catch (e) {
      if (n > 20) throw e;
      wanted = `${name.slice(0, dot)}-${n}${name.slice(dot)}`;
    }
  }
  try {
    await file.write(bytes);
  } catch (e) {
    // A half-written file must not look like a good one. It is the file made just above.
    try {
      file.delete();
    } catch {
      // The failure is reported anyway.
    }
    throw e;
  }
  const real = file.name.split(':').at(-1)!;
  return real.endsWith(name.slice(dot)) ? real : '';
}
