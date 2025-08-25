import {
  type ComponentEntry,
  type ComponentVersionEntry,
  createComponent,
  updateComponent,
  deleteComponent,
  getAllComponents,
  getComponent,
  getVersionsByComponent,
  createComponentVersion,
  restoreComponentToVersion,
} from '../lib/database';

export const listComponents = async (): Promise<ComponentEntry[]> => {
  return getAllComponents();
};

export const fetchComponent = async (id: string): Promise<ComponentEntry | null> => {
  return getComponent(id);
};

export const createComponentRecord = async (entry: Omit<ComponentEntry, 'created_at' | 'updated_at'>): Promise<void> => {
  return createComponent(entry);
};

export const updateComponentRecord = async (
  id: string,
  fields: Partial<Pick<ComponentEntry, 'name' | 'code'>>,
): Promise<void> => {
  return updateComponent(id, fields);
};

export const deleteComponentRecord = async (id: string): Promise<void> => {
  return deleteComponent(id);
};

export const listComponentVersions = async (componentId: string): Promise<ComponentVersionEntry[]> => {
  return getVersionsByComponent(componentId);
};

export const createVersionSnapshot = async (
  entry: Omit<ComponentVersionEntry, 'created_at'>,
): Promise<void> => {
  return createComponentVersion(entry);
};

export const restoreToVersion = async (componentId: string, versionId: string): Promise<void> => {
  return restoreComponentToVersion(componentId, versionId);
};


