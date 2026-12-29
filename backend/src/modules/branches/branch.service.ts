import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { CounterDevice } from '../counter/counter-device.model';
import { Shop } from '../shops/shop.model';
import { Branch } from './branch.model';
import type { AddBranchInput, SaveBranchInput } from './branch.validation';

export const MAIN_BRANCH_NAME = 'Main branch';
/** Also closed ones, so that nobody fills the table. */
const MAX_ROWS = 100;

const word = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What the shop's plan allows. The admin can give one shop more counter phones. */
export const limitsOf = (shop: Shop) => ({
  branches: shop.maxBranches,
  counters: shop.maxCounters + shop.extraCounters,
});

/** Everything that counts branches or counter phones waits for this lock. */
export const lockShop = (shopId: string, transaction: Transaction): Promise<Shop> =>
  Shop.findByPk(shopId, { transaction, lock: transaction.LOCK.UPDATE, rejectOnEmpty: true });

/** The branches after the first one, oldest first. */
export const listBranches = (shopId: string): Promise<Branch[]> =>
  Branch.findAll({ where: { shopId }, order: [['createdAt', 'ASC'], ['id', 'ASC']] });

export const countCounters = (shopId: string, transaction?: Transaction): Promise<number> =>
  CounterDevice.count({ where: { shopId, revokedAt: null }, transaction });

/** Open branches, with the first one. */
export const countOpenBranches = async (shop: Shop, transaction?: Transaction) =>
  (shop.mainBranchClosedAt ? 0 : 1) +
  (await Branch.count({ where: { shopId: shop.id, closedAt: null }, transaction }));

async function requireRoom(shop: Shop, transaction: Transaction): Promise<void> {
  if ((await countOpenBranches(shop, transaction)) < shop.maxBranches) return;
  throw new AppError(
    409,
    'BRANCH_LIMIT',
    `Your plan allows ${word(shop.maxBranches, 'branch', 'branches')}. Choose a bigger plan to open more.`,
  );
}

export const addBranch = (shopId: string, input: AddBranchInput): Promise<Branch> =>
  sequelize.transaction(async (transaction) => {
    const shop = await lockShop(shopId, transaction);
    await requireRoom(shop, transaction);
    if ((await Branch.count({ where: { shopId }, transaction })) >= MAX_ROWS) {
      throw new AppError(409, 'TOO_MANY_BRANCHES', 'Please open a closed branch again instead.');
    }
    return Branch.create({ ...input, shopId }, { transaction });
  });

/** Changes a branch. The first one (null) has no address here: the shop has its own map link. */
export const saveBranch = (
  shopId: string,
  branchId: string | null,
  { name, address, isOpen }: SaveBranchInput,
): Promise<void> =>
  sequelize.transaction(async (transaction) => {
    const shop = await lockShop(shopId, transaction);
    if (branchId === null) {
      if (isOpen === false && (await Branch.count({ where: { shopId }, transaction })) === 0) {
        throw new AppError(409, 'ONLY_BRANCH', 'This is your only branch.');
      }
      if (isOpen && shop.mainBranchClosedAt) await requireRoom(shop, transaction);
      await shop.update(
        {
          ...(name !== undefined && { mainBranchName: name }),
          ...(isOpen !== undefined && { mainBranchClosedAt: isOpen ? null : new Date() }),
        },
        { transaction },
      );
      if (isOpen === false) await stopCounters({ shopId, branchId: null }, transaction);
      return;
    }
    const branch = await Branch.findOne({ where: { id: branchId, shopId }, transaction });
    if (!branch) throw new AppError(404, 'BRANCH_NOT_FOUND', 'Branch not found.');
    if (isOpen && branch.closedAt) await requireRoom(shop, transaction);
    await branch.update(
      { name, address, ...(isOpen !== undefined && { closedAt: isOpen ? null : new Date() }) },
      { transaction },
    );
    if (isOpen === false) await stopCounters({ shopId, branchId }, transaction);
  });

const stopCounters = (where: { shopId: string; branchId?: string | null; id?: string[] }, transaction: Transaction) =>
  CounterDevice.update({ revokedAt: new Date() }, { where: { ...where, revokedAt: null }, transaction });

/** Throws when a counter cannot run in this branch. */
export async function requireOpenBranch(
  shop: Shop,
  branchId: string | null,
  transaction: Transaction,
): Promise<void> {
  const isOpen =
    branchId === null
      ? shop.mainBranchClosedAt === null
      : (await Branch.count({
          where: { id: branchId, shopId: shop.id, closedAt: null },
          transaction,
        })) > 0;
  if (!isOpen) throw new AppError(404, 'BRANCH_NOT_FOUND', 'This branch is closed.');
}

/**
 * After a change to a smaller plan: the oldest branches stay open, and the counter phones used last
 * stay on. The owner can open another branch instead afterwards. Nothing is deleted.
 */
export async function closeWhatIsOver(shop: Shop, transaction: Transaction): Promise<void> {
  const shopId = shop.id;
  const limits = limitsOf(shop);
  const extra = await Branch.findAll({
    where: { shopId, closedAt: null },
    order: [['createdAt', 'ASC'], ['id', 'ASC']],
    offset: limits.branches - (shop.mainBranchClosedAt ? 0 : 1),
    transaction,
  });
  for (const branch of extra) {
    await branch.update({ closedAt: new Date() }, { transaction });
    await stopCounters({ shopId, branchId: branch.id }, transaction);
  }
  const phones = await CounterDevice.findAll({
    where: { shopId, revokedAt: null },
    order: [sequelize.literal('last_seen_at DESC NULLS LAST')],
    offset: limits.counters,
    transaction,
  });
  if (phones.length > 0) await stopCounters({ shopId, id: phones.map((d) => d.id) }, transaction);
}

/** The names for the counter screens and lists: branch id to name. */
export async function branchNames(shop: Shop, ids: (string | null)[]): Promise<Map<string | null, string>> {
  const wanted = [...new Set(ids.filter((id) => id !== null))];
  const rows = wanted.length ? await Branch.findAll({ where: { id: { [Op.in]: wanted } } }) : [];
  return new Map<string | null, string>([
    [null, shop.mainBranchName ?? MAIN_BRANCH_NAME],
    ...rows.map((branch): [string, string] => [branch.id, branch.name]),
  ]);
}
