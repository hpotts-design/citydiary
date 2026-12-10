'use client';

import { sounds } from '../../lib/sound';
import { ListIcon, PlusIcon, UsersIcon } from './icons';

// Bottom glass pill: the list, compare mode, and the one main action, Add.

interface TabBarProps {
  listOpen: boolean;
  onToggleList: () => void;
  compareOn: boolean;
  onToggleCompare: () => void;
  onAdd: () => void;
}

export function TabBar({ listOpen, onToggleList, compareOn, onToggleCompare, onAdd }: TabBarProps) {
  return (
    <nav className="glass tabbar" aria-label="Main" data-map-obstacle>
      <button
        type="button"
        className={`tab${listOpen ? ' is-selected' : ''}`}
        aria-pressed={listOpen}
        onClick={() => {
          sounds.click();
          onToggleList();
        }}
      >
        <ListIcon size={20} />
        <span>List</span>
      </button>
      <button
        type="button"
        className={`tab${compareOn ? ' is-selected' : ''}`}
        aria-pressed={compareOn}
        onClick={() => {
          sounds.click();
          onToggleCompare();
        }}
      >
        <UsersIcon size={20} />
        <span>Compare</span>
      </button>
      <button
        type="button"
        className="tab tab--add"
        aria-keyshortcuts="N"
        title="Add a place (N)"
        onClick={() => {
          sounds.click();
          onAdd();
        }}
      >
        <PlusIcon size={20} />
        <span>Add</span>
      </button>
    </nav>
  );
}
