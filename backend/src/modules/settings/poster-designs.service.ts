import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { logAction } from '../billing/admin-billing.service';
import { POSTER_DESIGNS, type PosterDesign } from '../shops/poster';

/** The poster designs that owners can choose, in the usual order. */
export async function getVisiblePosters(): Promise<PosterDesign[]> {
  const [row] = await sequelize.query<{ hidden: string[] }>(
    'SELECT hidden_posters AS hidden FROM app_settings WHERE id = 1',
    { type: QueryTypes.SELECT },
  );
  return POSTER_DESIGNS.filter((design) => !row!.hidden.includes(design));
}

/** Every design for the admin panel, with the number of shops that chose it. */
export async function listPosters() {
  const [visible, counts] = await Promise.all([
    getVisiblePosters(),
    sequelize.query<{ design: string; shops: number }>(
      `SELECT poster->>'design' AS design, count(*)::int AS shops FROM shops
       WHERE poster IS NOT NULL GROUP BY 1`,
      { type: QueryTypes.SELECT },
    ),
  ]);
  return POSTER_DESIGNS.map((design) => ({
    design,
    isVisible: visible.includes(design),
    shops: counts.find((row) => row.design === design)?.shops ?? 0,
  }));
}

/** Shows or hides one design for all owners. One design always stays. */
export async function setPosterVisible(design: PosterDesign, isVisible: boolean): Promise<void> {
  const changed = await sequelize.transaction(async (transaction) => {
    // The lock: two designs hidden at the same moment must not leave none.
    const [row] = await sequelize.query<{ hidden: string[] }>(
      'SELECT hidden_posters AS hidden FROM app_settings WHERE id = 1 FOR UPDATE',
      { type: QueryTypes.SELECT, transaction },
    );
    const hidden = new Set(row!.hidden);
    if (hidden.has(design) !== isVisible) return false;
    if (isVisible) hidden.delete(design);
    else hidden.add(design);
    if (POSTER_DESIGNS.every((name) => hidden.has(name))) {
      throw new AppError(409, 'LAST_POSTER', 'At least one poster must stay.');
    }
    await sequelize.query(
      `UPDATE app_settings SET hidden_posters = ARRAY(SELECT jsonb_array_elements_text(CAST(:hidden AS jsonb)))
       WHERE id = 1`,
      { replacements: { hidden: JSON.stringify([...hidden]) }, transaction },
    );
    return true;
  });
  if (changed) await logAction(null, `${isVisible ? 'Showed' : 'Hid'} the wall poster "${design}" for owners`);
}
