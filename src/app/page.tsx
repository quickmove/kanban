'use client';

import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { open, save, confirm, message } from '@tauri-apps/plugin-dialog';
import {
  getWorkDirectory,
  setWorkDirectory,
  getAllBoards,
  createBoard,
  createBoardEntry,
  updateBoard,
  deleteBoard,
  getBoard,
  getBoardItems,
  createBoardItem,
  updateBoardItem,
  deleteBoardItem,
  reorderBoardItems,
  updateLastOpened,
  exportBoardDatabase,
  importBoardDatabase,
  Board,
  BoardItem
} from '@/lib/database';
import MarkdownEditor from '@/components/MarkdownEditor';

type Status = 'pending' | 'in_progress' | 'completed';

const COLUMNS: { key: Status; title: string; color: string; gradient: string; dotColor: string }[] = [
  { key: 'pending', title: 'TODO', color: 'text-orange-400', gradient: 'from-orange-500/20 to-orange-600/5', dotColor: 'bg-orange-500' },
  { key: 'in_progress', title: 'DOING', color: 'text-blue-400', gradient: 'from-blue-500/20 to-blue-600/5', dotColor: 'bg-blue-500' },
  { key: 'completed', title: 'DONE', color: 'text-green-400', gradient: 'from-green-500/20 to-green-600/5', dotColor: 'bg-green-500' }
];

interface DragOverInfo {
  itemId: number;
  position: 'above' | 'below';
  targetStatus: Status;
}

export default function Home() {
  const [view, setView] = useState<'list' | 'board'>('list');
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [workDirConfigured, setWorkDirConfigured] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingBoard, setEditingBoard] = useState<Board | null>(null);
  const [newBoard, setNewBoard] = useState({ title: '', description: '' });

  const [currentBoard, setCurrentBoard] = useState<Board | null>(null);
  const [items, setItems] = useState<BoardItem[]>([]);
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItem, setNewItem] = useState({ title: '', content: '', status: 'pending' as Status, start_date: '', end_date: '' });
  const [editingItem, setEditingItem] = useState<number | null>(null);
  const [editItem, setEditItem] = useState({ title: '', content: '', start_date: '', end_date: '' });
  const [draggedItem, setDraggedItem] = useState<number | null>(null);
  const [dragOverInfo, setDragOverInfo] = useState<DragOverInfo | null>(null);
  const dragOverInfoRef = useRef<DragOverInfo | null>(null);

  useEffect(() => {
    checkWorkDirectory();
  }, []);

  const checkWorkDirectory = async () => {
    try {
      const workDir = await getWorkDirectory();
      if (workDir) {
        setWorkDirConfigured(true);
        await fetchBoards();
      }
    } catch (error) {
      console.error('Error checking work directory:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectWorkDirectory = async () => {
    try {
      const selected = await open({ directory: true, multiple: false, title: '选择工作目录' });
      if (selected) {
        const dirPath = selected as string;
        await setWorkDirectory(dirPath);
        await invoke('ensure_directories');
        setWorkDirConfigured(true);
        await fetchBoards();
      }
    } catch (error) {
      console.error('Error selecting work directory:', error);
    }
  };

  const fetchBoards = async () => {
    try {
      const data = await getAllBoards();
      setBoards(data);
    } catch (error) {
      console.error('Error fetching boards:', error);
    }
  };

  const handleCreateBoard = async () => {
    if (!newBoard.title.trim()) return;
    try {
      const board = await createBoard(newBoard.title, newBoard.description);
      setBoards([board, ...boards]);
      setShowCreateModal(false);
      setNewBoard({ title: '', description: '' });
    } catch (error) {
      console.error('Error creating board:', error);
    }
  };

  const handleDeleteBoard = async (id: number) => {
    const confirmed = await confirm('确定要删除这个看板吗？');
    if (!confirmed) return;
    try {
      await deleteBoard(id);
      setBoards(boards.filter(board => board.id !== id));
    } catch (error) {
      console.error('Error deleting board:', error);
    }
  };

  const handleImport = async () => {
    const selected = await open({ multiple: false, filters: [{ name: 'Database', extensions: ['db'] }], title: '导入看板文件' });
    if (!selected) return;
    try {
      const board = await createBoardEntry('未命名看板', '');
      await importBoardDatabase(selected as string, board.id);
      await fetchBoards();
      setEditingBoard(board);
      setShowEditModal(true);
    } catch (error) {
      console.error('Error importing board:', error);
      await message(`导入失败：${error}`, { title: '错误', kind: 'error' });
    }
  };

  const handleExportBoard = async (boardId: number) => {
    const selected = await save({ filters: [{ name: 'Database', extensions: ['db'] }], title: '导出看板' });
    if (!selected) return;
    try {
      await exportBoardDatabase(boardId, selected);
      await message('导出成功！', { title: '导出完成', kind: 'info' });
    } catch (error) {
      console.error('Error exporting board:', error);
      await message(`导出失败：${error}`, { title: '错误', kind: 'error' });
    }
  };

  const handleUpdateBoard = async () => {
    if (!editingBoard || !editingBoard.title.trim()) return;
    try {
      await updateBoard(editingBoard.id, editingBoard.title, editingBoard.description);
      setBoards(boards.map(b => b.id === editingBoard.id ? editingBoard : b));
      setShowEditModal(false);
      setEditingBoard(null);
    } catch (error) {
      console.error('Error updating board:', error);
    }
  };

  const handleOpenBoard = async (boardId: number) => {
    try {
      const boardData = await getBoard(boardId);
      if (!boardData) return;
      setCurrentBoard(boardData);
      await updateLastOpened(boardId);
      const itemsData = await getBoardItems(boardId);
      setItems(itemsData);
      setView('board');
    } catch (error) {
      console.error('Error opening board:', error);
    }
  };

  const handleBackToList = () => {
    setView('list');
    setCurrentBoard(null);
    setItems([]);
    fetchBoards();
  };

  const handleAddItem = async () => {
    if (!newItem.title.trim() || !currentBoard) return;
    try {
      const item = await createBoardItem(currentBoard.id, newItem.title, newItem.content, newItem.status, newItem.start_date || undefined, newItem.end_date || undefined);
      setItems([...items, item]);
      setShowAddItem(false);
      setNewItem({ title: '', content: '', status: 'pending', start_date: '', end_date: '' });
    } catch (error) {
      console.error('Error adding item:', error);
    }
  };

  const handleUpdateItem = async (itemId: number) => {
    if (!currentBoard) return;
    try {
      const startDate = editItem.start_date || null;
      const endDate = editItem.end_date || null;
      await updateBoardItem(currentBoard.id, itemId, editItem.title, editItem.content, undefined, startDate || undefined, endDate || undefined);
      setItems(items.map(item => item.id === itemId ? { ...item, title: editItem.title, content: editItem.content, start_date: startDate, end_date: endDate } : item));
      setEditingItem(null);
    } catch (error) {
      console.error('Error updating item:', error);
    }
  };

  const handleUpdateItemStatus = async (itemId: number, newStatus: Status) => {
    if (!currentBoard) return;
    try {
      await updateBoardItem(currentBoard.id, itemId, undefined, undefined, newStatus);
    } catch (error) {
      console.error('Error updating item status:', error);
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    const confirmed = await confirm('确定要删除这个项目吗？');
    if (!confirmed || !currentBoard) return;
    try {
      await deleteBoardItem(currentBoard.id, itemId);
      setItems(items.filter(item => item.id !== itemId));
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  const handleReorder = async (reorderedItems: BoardItem[]) => {
    if (!currentBoard) return;
    try {
      const updates = reorderedItems.map((item, index) => ({ id: item.id, sort_order: index }));
      await reorderBoardItems(currentBoard.id, updates);
    } catch (error) {
      console.error('Error reordering items:', error);
    }
  };

  const handleDragStart = (e: React.DragEvent, itemId: number) => {
    if (editingItem !== null) { e.preventDefault(); return; }
    setDraggedItem(itemId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', itemId.toString());
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverInfo(null);
    dragOverInfoRef.current = null;
  };

  const formatDate = (date: string | null) => {
    if (!date) return null;
    return new Date(date).toLocaleDateString('zh-CN');
  };

  const handleDrop = (e: React.DragEvent, targetStatus: Status) => {
    e.preventDefault();
    const draggedId = parseInt(e.dataTransfer.getData('text/plain'));
    const overInfo = dragOverInfoRef.current;
    if (!draggedId) { setDraggedItem(null); setDragOverInfo(null); dragOverInfoRef.current = null; return; }
    const draggedItemData = items.find(item => item.id === draggedId);
    if (!draggedItemData) return;
    const isSameStatus = draggedItemData.status === targetStatus;
    const updatedDraggedItem = { ...draggedItemData, status: targetStatus };
    const sourceItems = items.filter(item => item.status === draggedItemData.status && item.id !== draggedId);
    const targetItems = items.filter(item => item.status === targetStatus && item.id !== draggedId);
    const otherItems = items.filter(item => item.status !== draggedItemData.status && item.status !== targetStatus);
    let newTargetItems: BoardItem[];
    if (overInfo && overInfo.itemId !== draggedId && overInfo.itemId !== -1) {
      const targetIndex = targetItems.findIndex(item => item.id === overInfo.itemId);
      if (targetIndex === -1) { newTargetItems = [...targetItems, updatedDraggedItem]; }
      else if (overInfo.position === 'above') { newTargetItems = [...targetItems.slice(0, targetIndex), updatedDraggedItem, ...targetItems.slice(targetIndex)]; }
      else { newTargetItems = [...targetItems.slice(0, targetIndex + 1), updatedDraggedItem, ...targetItems.slice(targetIndex + 1)]; }
    } else { newTargetItems = [...targetItems, updatedDraggedItem]; }
    let allNewItems: BoardItem[];
    if (isSameStatus) {
      const newTargetWithOrder = newTargetItems.map((item, index) => ({ ...item, sort_order: index }));
      allNewItems = [...otherItems, ...newTargetWithOrder];
      handleReorder(newTargetWithOrder);
    } else {
      const newSourceItems = sourceItems.map((item, index) => ({ ...item, sort_order: index }));
      const newTargetWithOrder = newTargetItems.map((item, index) => ({ ...item, sort_order: index }));
      allNewItems = [...otherItems, ...newSourceItems, ...newTargetWithOrder];
      handleReorder([...newSourceItems, ...newTargetWithOrder]);
    }
    setItems(allNewItems);
    if (!isSameStatus) { handleUpdateItemStatus(draggedId, targetStatus); }
    setDraggedItem(null);
    setDragOverInfo(null);
    dragOverInfoRef.current = null;
  };

  const getItemsByStatus = (status: Status) => items.filter(item => item.status === status).sort((a, b) => a.sort_order - b.sort_order);
  const getDraggedItemStatus = (): Status | null => { if (!draggedItem) return null; const item = items.find(i => i.id === draggedItem); return item?.status || null; };
  const shouldShowLineAbove = (itemId: number) => dragOverInfo?.itemId === itemId && dragOverInfo.position === 'above' && draggedItem !== itemId;
  const shouldShowLineBelow = (itemId: number) => dragOverInfo?.itemId === itemId && dragOverInfo.position === 'below' && draggedItem !== itemId;
  const shouldShowEmptyColumnLine = (status: Status) => { if (!draggedItem) return false; const draggedStatus = getDraggedItemStatus(); const columnItems = getItemsByStatus(status); return columnItems.length === 0 && draggedStatus !== status && dragOverInfo?.itemId === -1 && dragOverInfo?.targetStatus === status; };

  const handleDragOverColumn = (e: React.DragEvent, status: Status) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const columnItems = getItemsByStatus(status);
    if (columnItems.length === 0) {
      if (dragOverInfoRef.current?.itemId !== -1 || dragOverInfoRef.current?.targetStatus !== status) {
        const newInfo: DragOverInfo = { itemId: -1, position: 'below', targetStatus: status };
        dragOverInfoRef.current = newInfo;
        setDragOverInfo(newInfo);
      }
      return;
    }
    const wrappers = (e.currentTarget as HTMLElement).querySelectorAll('.drag-item-wrapper');
    if (wrappers.length === 0) return;
    for (let i = 0; i < wrappers.length; i++) {
      const wrapper = wrappers[i] as HTMLElement;
      const rect = wrapper.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) {
        const info = columnItems[i];
        if (info && info.id !== draggedItem) {
          const newInfo: DragOverInfo = { itemId: info.id, position: 'above', targetStatus: status };
          if (!dragOverInfoRef.current || dragOverInfoRef.current.itemId !== info.id || dragOverInfoRef.current.position !== 'above' || dragOverInfoRef.current.targetStatus !== status) {
            dragOverInfoRef.current = newInfo;
            setDragOverInfo(newInfo);
          }
          return;
        }
      }
    }
    const lastItem = columnItems[columnItems.length - 1];
    if (lastItem && lastItem.id !== draggedItem) {
      const newInfo: DragOverInfo = { itemId: lastItem.id, position: 'below', targetStatus: status };
      if (!dragOverInfoRef.current || dragOverInfoRef.current.itemId !== lastItem.id || dragOverInfoRef.current.position !== 'below' || dragOverInfoRef.current.targetStatus !== status) {
        dragOverInfoRef.current = newInfo;
        setDragOverInfo(newInfo);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="glass-card p-8 text-center">
          <div className="w-12 h-12 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/60">加载中...</p>
        </div>
      </div>
    );
  }

  if (!workDirConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="glass-card p-12 text-center max-w-md">
          <div className="text-6xl mb-6">📁</div>
          <h2 className="text-2xl font-bold text-white mb-4">欢迎使用看板管理</h2>
          <p className="text-white/60 mb-8">首次使用，请选择一个目录作为工作目录，所有看板数据将存储在此目录下。</p>
          <button onClick={handleSelectWorkDirectory} className="btn-primary w-full">选择工作目录</button>
        </div>
      </div>
    );
  }

  if (view === 'board' && currentBoard) {
    return (
      <div className="min-h-screen">
        <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <button onClick={handleBackToList} className="btn-secondary flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                返回
              </button>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">{currentBoard.title.charAt(0)}</div>
              <h1 className="text-2xl font-bold text-white">{currentBoard.title}</h1>
            </div>
            <button onClick={() => setShowAddItem(true)} className="btn-primary flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              添加任务
            </button>
          </div>

          {showAddItem && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="glass-card p-8 w-full max-w-2xl animate-slide-up">
                <h3 className="text-xl font-bold text-white mb-6">添加新任务</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2">标题</label>
                    <input type="text" value={newItem.title} onChange={(e) => setNewItem({ ...newItem, title: e.target.value })} className="glass-input w-full px-4 py-3" placeholder="请输入任务标题" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2">状态</label>
                    <select value={newItem.status} onChange={(e) => setNewItem({ ...newItem, status: e.target.value as Status })} className="glass-input w-full px-4 py-3">
                      <option value="pending" className="bg-gray-800">TODO</option>
                      <option value="in_progress" className="bg-gray-800">DOING</option>
                      <option value="completed" className="bg-gray-800">DONE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2">内容（支持 Markdown）</label>
                    <MarkdownEditor value={newItem.content} onChange={(value: string) => setNewItem({ ...newItem, content: value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-sm font-medium text-white/70 mb-2">开始日期</label><input type="date" value={newItem.start_date} onChange={(e) => setNewItem({ ...newItem, start_date: e.target.value })} className="glass-input w-full px-4 py-3" /></div>
                    <div><label className="block text-sm font-medium text-white/70 mb-2">结束日期</label><input type="date" value={newItem.end_date} onChange={(e) => setNewItem({ ...newItem, end_date: e.target.value })} className="glass-input w-full px-4 py-3" /></div>
                  </div>
                </div>
                <div className="flex justify-end gap-3 mt-8">
                  <button onClick={() => setShowAddItem(false)} className="btn-secondary">取消</button>
                  <button onClick={handleAddItem} className="btn-primary">添加</button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {COLUMNS.map((column) => {
              const columnItems = getItemsByStatus(column.key);
              return (
                <div key={column.key} data-column={column.key} onDragOver={(e) => handleDragOverColumn(e, column.key)} onDrop={(e) => handleDrop(e, column.key)} className="glass-card p-4 min-h-[500px]">
                  <div className={`flex items-center justify-between mb-6 p-4 rounded-xl bg-gradient-to-r ${column.gradient}`}>
                    <div className="flex items-center gap-3"><div className={`w-3 h-3 rounded-full ${column.dotColor}`} /><h2 className={`text-lg font-bold ${column.color}`}>{column.title}</h2></div>
                    <span className={`text-sm font-medium ${column.color} bg-white/10 px-3 py-1 rounded-full`}>{columnItems.length}</span>
                  </div>
                  <div className="space-y-3">
                    {columnItems.length === 0 ? (
                      <div className="relative text-center py-12 text-white/30">
                        {shouldShowEmptyColumnLine(column.key) && <div className="absolute top-4 left-4 right-4 h-0.5 bg-blue-500 rounded-full shadow-lg shadow-blue-500/50 z-10" />}
                        <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                        <p className="text-sm">拖放任务到此处</p>
                      </div>
                    ) : (
                      columnItems.map((item) => (
                          <div key={item.id} data-id={item.id} className="drag-item-wrapper relative">
                          {shouldShowLineAbove(item.id) && <div className="absolute -top-1.5 left-0 right-0 h-0.5 bg-blue-500 rounded-full shadow-lg shadow-blue-500/50 z-10" />}
                          <div draggable={editingItem === null} onDragStart={(e) => handleDragStart(e, item.id)} onDragEnd={handleDragEnd} className={`glass-card p-4 transition-all ${editingItem !== item.id ? 'cursor-grab active:cursor-grabbing' : ''} ${draggedItem === item.id ? 'opacity-30 scale-95' : ''}`}>
                            {editingItem === item.id ? (
                              <div className="space-y-3">
                                <input type="text" value={editItem.title} onChange={(e) => setEditItem({ ...editItem, title: e.target.value })} className="glass-input w-full px-3 py-2 text-sm" />
                                <MarkdownEditor value={editItem.content} onChange={(value: string) => setEditItem({ ...editItem, content: value })} />
                                <div className="grid grid-cols-2 gap-2">
                                  <div><label className="block text-xs text-white/50 mb-1">开始日期</label><input type="date" value={editItem.start_date || ''} onChange={(e) => setEditItem({ ...editItem, start_date: e.target.value || '' })} className="glass-input w-full px-2 py-1 text-xs" /></div>
                                  <div><label className="block text-xs text-white/50 mb-1">结束日期</label><input type="date" value={editItem.end_date || ''} onChange={(e) => setEditItem({ ...editItem, end_date: e.target.value || '' })} className="glass-input w-full px-2 py-1 text-xs" /></div>
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button onClick={() => setEditingItem(null)} className="btn-secondary text-xs px-3 py-1.5">取消</button>
                                  <button onClick={() => handleUpdateItem(item.id)} className="btn-primary text-xs px-3 py-1.5">保存</button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex justify-between items-start mb-3">
                                  <h3 className="font-medium text-white">{item.title}</h3>
                                  <div className="flex gap-1">
                                    <button onClick={() => { setEditingItem(item.id); setEditItem({ title: item.title, content: item.content, start_date: item.start_date || '', end_date: item.end_date || '' }); }} className="text-white/30 hover:text-blue-400 p-1">
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </button>
                                    <button onClick={() => handleDeleteItem(item.id)} className="text-white/30 hover:text-red-400 p-1">
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </button>
                                  </div>
                                </div>
                                {item.content && <div className="text-sm text-white/50 markdown-content"><MarkdownPreview content={item.content} /></div>}
                                <div className="flex items-center justify-between pt-3 mt-3 border-t border-white/5">
                                  <div className="text-xs text-white/30">
                                    {item.start_date && item.end_date ? <span>{formatDate(item.start_date)} ~ {formatDate(item.end_date)}</span> : item.start_date ? <span>{formatDate(item.start_date)} ~</span> : <span>{formatDate(item.created_at)}</span>}
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                          {shouldShowLineBelow(item.id) && <div className="absolute -bottom-1.5 left-0 right-0 h-0.5 bg-blue-500 rounded-full shadow-lg shadow-blue-500/50 z-10" />}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-2xl font-bold text-white">最近打开的看板</h1>
          <div className="flex gap-3">
            <button onClick={handleImport} className="btn-secondary flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
              导入
            </button>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary">+ 新建看板</button>
          </div>
        </div>
        {boards.length === 0 ? (
          <div className="glass-card p-16 text-center">
            <div className="text-6xl mb-4">📋</div>
            <h3 className="text-xl font-semibold text-white mb-2">暂无看板</h3>
            <p className="text-white/40 mb-6">点击"新建看板"开始创建你的第一个看板</p>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary">立即创建</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {boards.map((board, i) => (
              <div key={board.id} className="glass-card p-6 cursor-pointer group" style={{ animationDelay: `${i * 50}ms` }} onClick={() => handleOpenBoard(board.id)}>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">{board.title.charAt(0)}</div>
                  <div className="flex gap-1">
                    <button onClick={(e) => { e.stopPropagation(); setEditingBoard(board); setShowEditModal(true); }} className="text-white/30 hover:text-blue-400 p-1">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleExportBoard(board.id); }} className="text-white/30 hover:text-green-400 p-1" title="导出">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteBoard(board.id); }} className="text-white/30 hover:text-red-400 p-1">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-blue-400 transition-colors">{board.title}</h3>
                {board.description && <p className="text-white/40 text-sm line-clamp-2">{board.description}</p>}
                {board.last_opened_at && <p className="text-white/30 text-xs mt-3">最后打开: {new Date(board.last_opened_at).toLocaleString('zh-CN')}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="glass-card p-8 w-full max-w-md animate-slide-up">
            <h2 className="text-xl font-bold text-white mb-6">新建看板</h2>
            <div className="space-y-4">
              <div><label className="block text-sm font-medium text-white/70 mb-2">标题 <span className="text-red-400">*</span></label><input type="text" value={newBoard.title} onChange={(e) => setNewBoard({ ...newBoard, title: e.target.value })} className="glass-input w-full px-4 py-3" placeholder="请输入看板标题" /></div>
              <div><label className="block text-sm font-medium text-white/70 mb-2">描述</label><textarea value={newBoard.description} onChange={(e) => setNewBoard({ ...newBoard, description: e.target.value })} className="glass-input w-full px-4 py-3 resize-none" rows={3} placeholder="请输入看板描述（可选）" /></div>
            </div>
            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => setShowCreateModal(false)} className="btn-secondary">取消</button>
              <button onClick={handleCreateBoard} className="btn-primary">创建</button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && editingBoard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="glass-card p-8 w-full max-w-md animate-slide-up">
            <h2 className="text-xl font-bold text-white mb-6">编辑看板</h2>
            <div className="space-y-4">
              <div><label className="block text-sm font-medium text-white/70 mb-2">标题 <span className="text-red-400">*</span></label><input type="text" value={editingBoard.title} onChange={(e) => setEditingBoard({ ...editingBoard, title: e.target.value })} className="glass-input w-full px-4 py-3" placeholder="请输入看板标题" /></div>
              <div><label className="block text-sm font-medium text-white/70 mb-2">描述</label><textarea value={editingBoard.description || ''} onChange={(e) => setEditingBoard({ ...editingBoard, description: e.target.value })} className="glass-input w-full px-4 py-3 resize-none" rows={3} placeholder="请输入看板描述（可选）" /></div>
            </div>
            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => { setShowEditModal(false); setEditingBoard(null); }} className="btn-secondary">取消</button>
              <button onClick={handleUpdateBoard} className="btn-primary">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MarkdownPreview({ content }: { content: string }) {
  const [MarkdownComponent, setMarkdownComponent] = useState<React.ComponentType<{ children: string; remarkPlugins?: unknown[] }> | null>(null);
  useEffect(() => { Promise.all([import('react-markdown'), import('remark-gfm')]).then(([remarkMod, gfmMod]) => { const Markdown = remarkMod.default; const remarkGfm = gfmMod.default; setMarkdownComponent(() => (props: { children: string }) => <Markdown remarkPlugins={[remarkGfm]}>{props.children}</Markdown>); }); }, []);
  if (!MarkdownComponent) return <div className="whitespace-pre-wrap markdown-content">{content}</div>;
  return <div className="markdown-content"><MarkdownComponent>{content}</MarkdownComponent></div>;
}
