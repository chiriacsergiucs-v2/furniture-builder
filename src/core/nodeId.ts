/** The piece a project panel's node id belongs to: the part before the first `:`. */
export const itemIdOf = (nodeId: string): string => nodeId.split(':')[0];
