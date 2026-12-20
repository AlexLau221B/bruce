import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parseStoredData, parseStoredPlan, serializeStoredData, type StoredData, type StoredPlan } from './data';

async function writeTextAtomic(filePath: string, text: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporary, text, 'utf8');
    await fs.rename(temporary, filePath);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

export async function readDataFile(filePath: string): Promise<StoredData> {
  const text = await fs.readFile(filePath, 'utf8');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(`data.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  return parseStoredData(raw);
}

export async function writeDataFile(filePath: string, data: StoredData): Promise<void> {
  await writeTextAtomic(filePath, serializeStoredData(data));
}

export async function readPlanFile(filePath: string): Promise<StoredPlan | null> {
  try {
    const text = await fs.readFile(filePath, 'utf8');
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      throw new Error(`plan.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    return parseStoredPlan(raw);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function writePlanFile(filePath: string, plan: StoredPlan): Promise<void> {
  await writeTextAtomic(filePath, JSON.stringify(plan, null, 2) + '\n');
}
