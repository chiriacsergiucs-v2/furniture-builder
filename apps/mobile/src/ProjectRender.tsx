// ADR-326: a picture of the whole project (ADR-068): every piece and model in the room, with the walls' and the floor's
// backgrounds, lit and saved as the single piece's is. Every box comes from the shared model (ADR-004).
import { tr } from '@furniture-builder/i18n';
import { useMemo } from 'react';
import type { Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { setRooms } from '@furniture-builder/core/setRoom';
import { BoardMesh, NO_MATERIAL } from './boards3d';
import { boxBoard } from './projectView';
import { RenderView } from './RenderPlace';
import { ModelMesh, RoomShell, useBoardPictures } from './room3d';
import { boards, boundingSphere } from './scene3d';

export default function ProjectRender({ project }: { project: Project }) {
  const built = useMemo(() => buildProjectModel(project), [project]);
  const shown = useMemo(() => boards(built.model.panels, false), [built]);
  const sphere = useMemo(
    () => boundingSphere(shown.concat(built.models.map((m) => boxBoard(m.item.id, m.box)))),
    [built, shown],
  );
  const colours = useMemo(() => new Map(built.materials.map((m) => [m.id, m.color])), [built]);
  const pictures = useBoardPictures(built.model.panels, built.materials);
  const copies = useMemo(() => setRooms(project), [project]);
  return (
    <RenderView name={tr(project.name)} file={project.name} sphere={sphere} floor={0}>
      {project.room && <RoomShell room={project.room} solid />}
      {copies.map((sr) => (
        <RoomShell key={sr.set.id} room={sr.room} solid />
      ))}
      {shown.map((b) => (
        <BoardMesh
          key={b.id}
          board={b}
          colour={colours.get(b.materialId) ?? NO_MATERIAL}
          picture={pictures.get(b.id)}
          lit
        />
      ))}
      {built.models.map((m) => (
        <ModelMesh key={m.item.id} item={m.item} box={m.box} lit />
      ))}
    </RenderView>
  );
}
