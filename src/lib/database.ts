import Database from '@tauri-apps/plugin-sql';
import { invoke } from '@tauri-apps/api/core';

let appDb: Database | null = null;
const boardDbs: Map<number, Database> = new Map();

export async function getWorkDirectory(): Promise<string | null> {
  return await invoke<string | null>('get_work_directory');
}

export async function setWorkDirectory(path: string): Promise<void> {
  await invoke('set_work_directory', { path });
}

export async function getAppDatabase(): Promise<Database> {
  if (!appDb) {
    const dbPath = await invoke<string>('get_db_path');
    const dirPath = dbPath.substring(0, dbPath.lastIndexOf('/'));
    await invoke('create_directory', { path: dirPath });
    appDb = await Database.load(`sqlite:${dbPath}`);

    await appDb.execute(`
      CREATE TABLE IF NOT EXISTS boards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        file_name TEXT NOT NULL,
        last_opened_at TEXT,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
    `);
  }
  return appDb;
}

export async function getBoardDatabase(boardId: number): Promise<Database> {
  if (!boardDbs.has(boardId)) {
    const dbPath = await invoke<string>('get_db_path', { boardId });
    const dirPath = dbPath.substring(0, dbPath.lastIndexOf('/'));
    await invoke('create_directory', { path: dirPath });
    const db = await Database.load(`sqlite:${dbPath}`);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS board_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT DEFAULT '',
        sort_order INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'completed')),
        start_date TEXT,
        end_date TEXT,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
    `);

    boardDbs.set(boardId, db);
  }
  return boardDbs.get(boardId)!;
}

export async function closeBoardDatabase(boardId: number): Promise<void> {
  const db = boardDbs.get(boardId);
  if (db) {
    await db.close();
    boardDbs.delete(boardId);
  }
}

export async function getAllBoards(): Promise<Board[]> {
  const db = await getAppDatabase();
  return await db.select<Board[]>('SELECT * FROM boards ORDER BY last_opened_at DESC');
}

export async function getRecentBoards(limit: number = 20): Promise<Board[]> {
  const db = await getAppDatabase();
  return await db.select<Board[]>(
    'SELECT * FROM boards WHERE last_opened_at IS NOT NULL ORDER BY last_opened_at DESC LIMIT ?',
    [limit]
  );
}

export async function getBoard(id: number): Promise<Board | null> {
  const db = await getAppDatabase();
  const boards = await db.select<Board[]>('SELECT * FROM boards WHERE id = ?', [id]);
  return boards[0] || null;
}

export async function createBoard(
  title: string,
  description: string = ''
): Promise<Board> {
  const db = await getAppDatabase();

  const result = await db.execute(
    'INSERT INTO boards (title, description, file_name) VALUES (?, ?, ?)',
    [title, description, 'pending']
  );

  const newId = result.lastInsertId;
  const fileName = `${newId}.db`;

  await db.execute('UPDATE boards SET file_name = ? WHERE id = ?', [fileName, newId]);

  await getBoardDatabase(newId as number);

  const boards = await db.select<Board[]>('SELECT * FROM boards WHERE id = ?', [newId]);
  return boards[0];
}

export async function createBoardEntry(
  title: string,
  description: string = ''
): Promise<Board> {
  const db = await getAppDatabase();

  const result = await db.execute(
    'INSERT INTO boards (title, description, file_name) VALUES (?, ?, ?)',
    [title, description, 'pending']
  );

  const newId = result.lastInsertId;
  const fileName = `${newId}.db`;
  await db.execute('UPDATE boards SET file_name = ? WHERE id = ?', [fileName, newId]);

  const boards = await db.select<Board[]>('SELECT * FROM boards WHERE id = ?', [newId]);
  return boards[0];
}

export async function updateBoard(
  id: number,
  title?: string,
  description?: string
): Promise<void> {
  const db = await getAppDatabase();
  await db.execute(
    `UPDATE boards SET 
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      updated_at = datetime('now', 'localtime')
    WHERE id = ?`,
    [title, description, id]
  );
}

export async function deleteBoard(id: number): Promise<void> {
  const db = await getAppDatabase();

  await closeBoardDatabase(id);

  await db.execute('DELETE FROM boards WHERE id = ?', [id]);

  await invoke('delete_board_database', { boardId: id });
}

export async function updateLastOpened(boardId: number): Promise<void> {
  const db = await getAppDatabase();
  await db.execute(
    "UPDATE boards SET last_opened_at = datetime('now', 'localtime') WHERE id = ?",
    [boardId]
  );
}

export async function getBoardItems(boardId: number): Promise<BoardItem[]> {
  const db = await getBoardDatabase(boardId);
  return await db.select<BoardItem[]>('SELECT * FROM board_items ORDER BY sort_order');
}

export async function createBoardItem(
  boardId: number,
  title: string,
  content: string = '',
  status: string = 'pending',
  startDate?: string,
  endDate?: string
): Promise<BoardItem> {
  const db = await getBoardDatabase(boardId);

  const result = await db.execute(
    'INSERT INTO board_items (title, content, sort_order, status, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)',
    [title, content, 0, status, startDate || null, endDate || null]
  );

  const newId = result.lastInsertId;
  await db.execute('UPDATE board_items SET sort_order = ? WHERE id = ?', [newId, newId]);

  const items = await db.select<BoardItem[]>('SELECT * FROM board_items WHERE id = ?', [newId]);
  return items[0];
}

export async function updateBoardItem(
  boardId: number,
  itemId: number,
  title?: string,
  content?: string,
  status?: string,
  startDate?: string,
  endDate?: string
): Promise<void> {
  const db = await getBoardDatabase(boardId);
  await db.execute(
    `UPDATE board_items SET 
      title = COALESCE(?, title),
      content = COALESCE(?, content),
      status = COALESCE(?, status),
      start_date = ?,
      end_date = ?,
      updated_at = datetime('now', 'localtime')
    WHERE id = ?`,
    [title, content, status, startDate || null, endDate || null, itemId]
  );
}

export async function deleteBoardItem(boardId: number, itemId: number): Promise<void> {
  const db = await getBoardDatabase(boardId);
  await db.execute('DELETE FROM board_items WHERE id = ?', [itemId]);
}

export async function reorderBoardItems(
  boardId: number,
  items: { id: number; sort_order: number }[]
): Promise<void> {
  const db = await getBoardDatabase(boardId);
  for (const item of items) {
    await db.execute(
      "UPDATE board_items SET sort_order = ?, updated_at = datetime('now', 'localtime') WHERE id = ?",
      [item.sort_order, item.id]
    );
  }
}

export async function exportBoardDatabase(boardId: number, targetPath: string): Promise<void> {
  await invoke('export_board_database', { boardId, targetPath });
}

export async function importBoardDatabase(sourcePath: string, newBoardId: number): Promise<string> {
  return await invoke<string>('import_board_database', { sourcePath, newBoardId });
}

export interface Board {
  id: number;
  title: string;
  description: string;
  file_name: string;
  last_opened_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BoardItem {
  id: number;
  title: string;
  content: string;
  sort_order: number;
  status: 'pending' | 'in_progress' | 'completed';
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}
