import { 
  CareChecklistTemplate, 
  CareChecklistItem, 
  CareChecklistCompletion, 
  ChecklistItemCompletion, 
  DailyCompletionRecord, 
  CareLogEntry, 
  ChecklistItemEntryType 
} from '../types';

export const getTodayDateKey = (d = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDisplayTimestamp = (d = new Date()): string => {
  const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `Today, ${timeStr}`;
};

/**
 * Calculates daily completion stats for a specific date and set of templates/completions.
 */
export const calculateDailyCompletion = (
  templates: CareChecklistTemplate[],
  completions: CareChecklistCompletion[],
  dateKey: string = getTodayDateKey()
): DailyCompletionRecord => {
  // Active items across all templates
  const activeItems = templates.flatMap(t => t.items.filter(i => i.is_active));
  const total_items = activeItems.length;

  if (total_items === 0) {
    return {
      date: dateKey,
      total_items: 0,
      completed_items: 0,
      skipped_items: 0,
      completion_rate: 0
    };
  }

  // Get all completed/skipped items for dateKey
  const dateCompletions = completions.filter(c => c.date === dateKey);
  const allItemCompletions: ChecklistItemCompletion[] = dateCompletions.flatMap(c => c.items_completed);

  const activeItemIds = new Set(activeItems.map(i => i.id));

  let completed_items = 0;
  let skipped_items = 0;

  allItemCompletions.forEach(comp => {
    if (activeItemIds.has(comp.checklist_item_id)) {
      if (comp.status === 'completed') completed_items++;
      if (comp.status === 'skipped') skipped_items++;
    }
  });

  const completion_rate = Math.round((completed_items / total_items) * 100);

  return {
    date: dateKey,
    total_items,
    completed_items,
    skipped_items,
    completion_rate
  };
};

/**
 * Handles checking/completing an item.
 * Instantly creates a CareLogEntry with suffix "(completed via Daily Checklist)"
 */
export const completeChecklistItem = (
  item: CareChecklistItem,
  templateId: string,
  familyId: string,
  caregiverId: string,
  caregiverName: string,
  currentCompletions: CareChecklistCompletion[],
  dateKey: string = getTodayDateKey()
): {
  newLogEntry: CareLogEntry;
  updatedCompletions: CareChecklistCompletion[];
} => {
  const logId = `log_chk_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
  
  const newLogEntry: CareLogEntry = {
    id: logId,
    familyId,
    caregiverId,
    caregiverName,
    entryType: item.entry_type,
    title: item.label,
    content: `${item.auto_log_text} (completed via Daily Checklist)`,
    createdAt: formatDisplayTimestamp()
  };

  const completionItem: ChecklistItemCompletion = {
    checklist_item_id: item.id,
    completed_at: new Date().toISOString(),
    status: 'completed',
    log_entry_id: logId
  };

  const updatedCompletions = [...currentCompletions];
  const tplCompIndex = updatedCompletions.findIndex(
    c => c.template_id === templateId && c.date === dateKey && c.family_id === familyId
  );

  if (tplCompIndex >= 0) {
    const existingTplComp = updatedCompletions[tplCompIndex];
    const filteredItems = existingTplComp.items_completed.filter(
      i => i.checklist_item_id !== item.id
    );
    updatedCompletions[tplCompIndex] = {
      ...existingTplComp,
      completed_by_user_id: caregiverId,
      items_completed: [...filteredItems, completionItem]
    };
  } else {
    updatedCompletions.push({
      id: `comp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      family_id: familyId,
      template_id: templateId,
      date: dateKey,
      completed_by_user_id: caregiverId,
      items_completed: [completionItem]
    });
  }

  return { newLogEntry, updatedCompletions };
};

/**
 * Handles skipping an item with optional reason.
 * Creates a CareLogEntry with entry_type='note', content="[Item] skipped — [reason]"
 */
export const skipChecklistItem = (
  item: CareChecklistItem,
  reason: string | undefined,
  templateId: string,
  familyId: string,
  caregiverId: string,
  caregiverName: string,
  currentCompletions: CareChecklistCompletion[],
  dateKey: string = getTodayDateKey()
): {
  newLogEntry: CareLogEntry;
  updatedCompletions: CareChecklistCompletion[];
} => {
  const logId = `log_skip_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
  const cleanReason = reason?.trim();
  const content = cleanReason 
    ? `[${item.label}] skipped — ${cleanReason}`
    : `[${item.label}] skipped`;

  const newLogEntry: CareLogEntry = {
    id: logId,
    familyId,
    caregiverId,
    caregiverName,
    entryType: 'note',
    title: `${item.label} (Skipped)`,
    content,
    createdAt: formatDisplayTimestamp()
  };

  const completionItem: ChecklistItemCompletion = {
    checklist_item_id: item.id,
    completed_at: new Date().toISOString(),
    status: 'skipped',
    skip_reason: cleanReason,
    log_entry_id: logId
  };

  const updatedCompletions = [...currentCompletions];
  const tplCompIndex = updatedCompletions.findIndex(
    c => c.template_id === templateId && c.date === dateKey && c.family_id === familyId
  );

  if (tplCompIndex >= 0) {
    const existingTplComp = updatedCompletions[tplCompIndex];
    const filteredItems = existingTplComp.items_completed.filter(
      i => i.checklist_item_id !== item.id
    );
    updatedCompletions[tplCompIndex] = {
      ...existingTplComp,
      completed_by_user_id: caregiverId,
      items_completed: [...filteredItems, completionItem]
    };
  } else {
    updatedCompletions.push({
      id: `comp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      family_id: familyId,
      template_id: templateId,
      date: dateKey,
      completed_by_user_id: caregiverId,
      items_completed: [completionItem]
    });
  }

  return { newLogEntry, updatedCompletions };
};

/**
 * Removes completion status for an item (uncheck)
 */
export const uncheckChecklistItem = (
  itemId: string,
  templateId: string,
  familyId: string,
  currentCompletions: CareChecklistCompletion[],
  dateKey: string = getTodayDateKey()
): CareChecklistCompletion[] => {
  return currentCompletions.map(c => {
    if (c.template_id === templateId && c.date === dateKey && c.family_id === familyId) {
      return {
        ...c,
        items_completed: c.items_completed.filter(i => i.checklist_item_id !== itemId)
      };
    }
    return c;
  });
};

/**
 * Adds a custom item to a template (Max 10 per block).
 */
export const addCustomChecklistItem = (
  template: CareChecklistTemplate,
  label: string,
  entryType: ChecklistItemEntryType,
  autoLogText: string
): CareChecklistTemplate => {
  if (template.items.length >= 10) {
    throw new Error('Maximum limit of 10 items per time block reached.');
  }

  const newItem: CareChecklistItem = {
    id: `custom_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    label: label.trim(),
    entry_type: entryType,
    auto_log_text: autoLogText.trim() || label.trim(),
    is_custom: true,
    is_active: true,
    sort_order: template.items.length + 1
  };

  return {
    ...template,
    items: [...template.items, newItem]
  };
};

/**
 * Reorders items inside a template.
 */
export const reorderChecklistItems = (
  template: CareChecklistTemplate,
  fromIndex: number,
  toIndex: number
): CareChecklistTemplate => {
  if (fromIndex < 0 || fromIndex >= template.items.length || toIndex < 0 || toIndex >= template.items.length) {
    return template;
  }
  const items = [...template.items];
  const [moved] = items.splice(fromIndex, 1);
  items.splice(toIndex, 0, moved);

  // Update sort order
  const reordered = items.map((it, index) => ({
    ...it,
    sort_order: index + 1
  }));

  return {
    ...template,
    items: reordered
  };
};

/**
 * Toggles an item active/inactive.
 */
export const toggleChecklistItemActive = (
  template: CareChecklistTemplate,
  itemId: string
): CareChecklistTemplate => {
  return {
    ...template,
    items: template.items.map(it => 
      it.id === itemId ? { ...it, is_active: !it.is_active } : it
    )
  };
};

/**
 * Updates block target time (e.g., "08:30").
 */
export const updateTemplateTime = (
  template: CareChecklistTemplate,
  newTime: string
): CareChecklistTemplate => {
  return {
    ...template,
    time: newTime
  };
};
