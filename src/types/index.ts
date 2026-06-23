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

export interface CreateBoardInput {
  title: string;
  description?: string;
}

export interface UpdateBoardInput {
  title?: string;
  description?: string;
}

export interface CreateItemInput {
  title: string;
  content?: string;
  status?: 'pending' | 'in_progress' | 'completed';
  start_date?: string;
  end_date?: string;
}

export interface UpdateItemInput {
  title?: string;
  content?: string;
  status?: 'pending' | 'in_progress' | 'completed';
  start_date?: string;
  end_date?: string;
}
