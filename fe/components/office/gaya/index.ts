/** Pembangun gaya 3D bawaan (gaya asli). */
import { asli } from './asli';
import type { Kit } from './alat';

export const buatKitGaya = (id?: string | null): Kit => {
  void id;
  return asli.buat();
};
