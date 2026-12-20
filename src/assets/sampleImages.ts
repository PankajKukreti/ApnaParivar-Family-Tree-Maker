import coverMistyMountains from './images/cover_misty_mountains_1797752352038.jpg';
import coverQuietBeach from './images/cover_quiet_beach_1797752352110.jpg';
import coverSunlitHills from './images/cover_sunlit_hills_1797752351838.jpg';
import coverPeacefulGarden from './images/cover_peaceful_garden_1797752351547.jpg';
import galleryVintageTea from './images/gallery_vintage_tea_1797752351729.jpg';
import galleryCourtyardArch from './images/gallery_courtyard_arch_1797752354663.jpg';

// 24 distinct portraits — one unique face for every person in the example family!
import portraitHarish from './images/portrait_elder_man_1797753362471.jpg';
import portraitKamla from './images/portrait_elder_woman_1797753361983.jpg';
import portraitRamesh from './images/portrait_mature_man_1797753361326.jpg';
import portraitMeera from './images/portrait_mature_woman_1797753362595.jpg';
import portraitSunita from './images/portrait_sunita_1797755677808.jpg';
import portraitKavita from './images/portrait_kavita_1797755678133.jpg';
import portraitSuresh from './images/portrait_suresh_1797755677820.jpg';
import portraitVikram from './images/portrait_young_man_1797753361097.jpg';
import portraitAnjali from './images/portrait_young_woman_1797753362866.jpg';
import portraitDeepak from './images/portrait_deepak_1797755678697.jpg';
import portraitPriya from './images/portrait_priya_1797755679913.jpg';
import portraitArjun from './images/portrait_arjun_1797755679851.jpg';
import portraitRohit from './images/portrait_rohit_1797755678906.jpg';
import portraitPooja from './images/portrait_pooja_1797755704295.jpg';
import portraitNeha from './images/portrait_neha_1797755700120.jpg';
import portraitKaran from './images/portrait_karan_1797755680462.jpg';
import portraitAarav from './images/portrait_boy_child_1797753362405.jpg';
import portraitVihaan from './images/portrait_vihaan_1797755701279.jpg';
import portraitAnanya from './images/portrait_girl_child_1797753363495.jpg';
import portraitDiya from './images/portrait_diya_1797755706614.jpg';
import portraitKabir from './images/portrait_kabir_1797755702998.jpg';
import portraitIshaan from './images/portrait_ishaan_1797755700128.jpg';
import portraitReyansh from './images/portrait_reyansh_1797755705440.jpg';
import portraitDev from './images/portrait_dev_1797755704267.jpg';

export const COVER_PRESETS: Array<{ id: string; label: string; src: string }> = [
  { id: 'mountains', label: 'Misty Mountains', src: coverMistyMountains },
  { id: 'beach', label: 'Quiet Beach', src: coverQuietBeach },
  { id: 'hills', label: 'Sunlit Hills', src: coverSunlitHills },
  { id: 'garden', label: 'Peaceful Garden', src: coverPeacefulGarden },
];

export const DEFAULT_GALLERY_SCENES: Array<{
  id: string;
  dataUrl: string;
  caption: string;
  year?: string;
}> = [
  { id: 'scene_tea', dataUrl: galleryVintageTea, caption: 'Morning tea on the veranda' },
  { id: 'scene_arch', dataUrl: galleryCourtyardArch, caption: 'Sunlit courtyard pathway' },
  { id: 'scene_mountains', dataUrl: coverMistyMountains, caption: 'Quiet mountain view' },
  { id: 'scene_beach', dataUrl: coverQuietBeach, caption: 'Peaceful morning shore' },
];

/** Curated unique local portraits for all 24 members of the built-in example family */
const SAMPLE_PORTRAITS_BY_ID: Record<string, string> = {
  p_harish: portraitHarish,
  p_kamla: portraitKamla,
  p_ramesh: portraitRamesh,
  p_meera: portraitMeera,
  p_sunita: portraitSunita,
  p_kavita: portraitKavita,
  p_suresh: portraitSuresh,
  p_vikram: portraitVikram,
  p_anjali: portraitAnjali,
  p_deepak: portraitDeepak,
  p_priya: portraitPriya,
  p_arjun: portraitArjun,
  p_rohit: portraitRohit,
  p_pooja: portraitPooja,
  p_neha: portraitNeha,
  p_karan: portraitKaran,
  p_aarav: portraitAarav,
  p_vihaan: portraitVihaan,
  p_ananya: portraitAnanya,
  p_diya: portraitDiya,
  p_kabir: portraitKabir,
  p_ishaan: portraitIshaan,
  p_reyansh: portraitReyansh,
  p_dev: portraitDev,
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getSamplePortraitForPerson(personId: string): string | undefined {
  return SAMPLE_PORTRAITS_BY_ID[personId];
}

export function getResolvedPhotoUrl(person: { id: string; photoUrl?: string }): string | undefined {
  if (person.photoUrl) return person.photoUrl;
  return SAMPLE_PORTRAITS_BY_ID[person.id];
}

export function getDefaultCoverForPerson(personId: string): string {
  return COVER_PRESETS[hashString(personId) % COVER_PRESETS.length].src;
}

/** Only the built-in example family gets sample scenery photos — never real families */
export function isExampleFamilyPerson(personId: string): boolean {
  return Boolean(SAMPLE_PORTRAITS_BY_ID[personId]);
}

export function getSampleGalleryForPerson(personId: string) {
  const start = hashString(personId) % DEFAULT_GALLERY_SCENES.length;
  return [
    DEFAULT_GALLERY_SCENES[start],
    DEFAULT_GALLERY_SCENES[(start + 1) % DEFAULT_GALLERY_SCENES.length],
  ];
}
