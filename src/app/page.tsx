import employees from "@/database/employees.json";
import employeeAssignments from "@/database/employee_assignments.json";
import jobPositions from "@/database/job_positions.json";
import jobPositionLevels from "@/database/job_position_levels.json";
import organizationUnitJobPositions from "@/database/organization_unit_job_positions.json";
import organizationUnitLevels from "@/database/organization_unit_levels.json";
import organizationUnits from "@/database/organization_units.json";

type OrganizationUnit = {
  id: string;
  name: string;
  code: string;
  short_name: string;
  organization_unit_level_id: string;
  organization_unit_parent_id: string | null;
};

type OrganizationLevel = {
  id: string;
  name: string;
  code: string;
  level: number;
};

type Assignment = {
  employee_id: string;
  organization_unit_id: string;
  job_position_id: string;
  end_date: string | null;
};

type JobPosition = {
  id: string;
  name: string;
  code: string;
  is_manager: boolean;
  job_position_level_id: string;
};

type JobPositionLevel = {
  id: string;
  code: string;
  name: string;
  level: number;
};

type UnitTreeNode = OrganizationUnit & {
  children: UnitTreeNode[];
};

type PositionTreeNode = JobPosition & {
  children: PositionTreeNode[];
};

const levelsById = new Map<string, OrganizationLevel>(
  (organizationUnitLevels as OrganizationLevel[]).map((level) => [
    level.id,
    level,
  ]),
);

const positionsById = new Map<string, JobPosition>(
  (jobPositions as JobPosition[]).map((position) => [position.id, position]),
);

const positionLevelsById = new Map<string, JobPositionLevel>(
  (jobPositionLevels as JobPositionLevel[]).map((level) => [level.id, level]),
);

const employeeNameById = new Map<string, string>(
  employees.map((employee) => [employee.id, employee.fullname]),
);

const activeAssignments = (employeeAssignments as Assignment[]).filter(
  (assignment) => assignment.end_date === null,
);

const assignmentsByUnitId = new Map<string, Assignment[]>();
for (const assignment of activeAssignments) {
  const currentAssignments =
    assignmentsByUnitId.get(assignment.organization_unit_id) ?? [];
  currentAssignments.push(assignment);
  assignmentsByUnitId.set(assignment.organization_unit_id, currentAssignments);
}

const allowedPositionsByUnitId = new Map<string, string[]>();
const allowedPositionIdsByUnitId = new Map<string, string[]>();
for (const rule of organizationUnitJobPositions) {
  const position = positionsById.get(rule.job_position_id);
  if (!position) continue;

  const current = allowedPositionsByUnitId.get(rule.organization_unit_id) ?? [];
  current.push(position.name);
  allowedPositionsByUnitId.set(rule.organization_unit_id, current);

  const currentIds =
    allowedPositionIdsByUnitId.get(rule.organization_unit_id) ?? [];
  currentIds.push(rule.job_position_id);
  allowedPositionIdsByUnitId.set(rule.organization_unit_id, currentIds);
}

function buildTree(units: OrganizationUnit[]): UnitTreeNode[] {
  const byParent = new Map<string | null, OrganizationUnit[]>();
  for (const unit of units) {
    const siblings = byParent.get(unit.organization_unit_parent_id) ?? [];
    siblings.push(unit);
    byParent.set(unit.organization_unit_parent_id, siblings);
  }

  const createNode = (unit: OrganizationUnit): UnitTreeNode => ({
    ...unit,
    children: (byParent.get(unit.id) ?? []).map(createNode),
  });

  return (byParent.get(null) ?? []).map(createNode);
}

function buildPositionTree(positions: JobPosition[]): PositionTreeNode[] {
  const sortedBySeniority = [...positions].sort((a, b) => {
    const aLevel =
      positionLevelsById.get(a.job_position_level_id)?.level ??
      Number.MAX_SAFE_INTEGER;
    const bLevel =
      positionLevelsById.get(b.job_position_level_id)?.level ??
      Number.MAX_SAFE_INTEGER;
    return aLevel - bLevel;
  });

  const levels = new Map<number, JobPosition[]>();
  for (const position of sortedBySeniority) {
    const seniority = positionLevelsById.get(
      position.job_position_level_id,
    )?.level;
    if (!seniority) continue;
    const bucket = levels.get(seniority) ?? [];
    bucket.push(position);
    levels.set(seniority, bucket);
  }

  const orderedLevels = [...levels.keys()].sort((a, b) => a - b);
  if (orderedLevels.length === 0) return [];

  const nodesById = new Map<string, PositionTreeNode>();
  for (const position of sortedBySeniority) {
    nodesById.set(position.id, { ...position, children: [] });
  }

  const roots: PositionTreeNode[] = [];
  let previousLevelNodes: PositionTreeNode[] = [];

  orderedLevels.forEach((level, levelIndex) => {
    const currentNodes = (levels.get(level) ?? [])
      .map((position) => nodesById.get(position.id))
      .filter((node): node is PositionTreeNode => Boolean(node));

    if (levelIndex === 0) {
      roots.push(...currentNodes);
      previousLevelNodes = currentNodes;
      return;
    }

    if (previousLevelNodes.length === 0) {
      roots.push(...currentNodes);
      previousLevelNodes = currentNodes;
      return;
    }

    // When a level has many positions, spread them under the nearest upper level.
    currentNodes.forEach((node, index) => {
      const parent = previousLevelNodes[index % previousLevelNodes.length];
      parent.children.push(node);
    });
    previousLevelNodes = currentNodes;
  });

  return roots;
}

function buildPositionTreeFromIds(positionIds: string[]): PositionTreeNode[] {
  const selectedPositions = positionIds
    .map((id) => positionsById.get(id))
    .filter((position): position is JobPosition => Boolean(position));

  return buildPositionTree(selectedPositions);
}

function UnitNode({ node }: { node: UnitTreeNode }) {
  const level = levelsById.get(node.organization_unit_level_id);
  const members = assignmentsByUnitId.get(node.id) ?? [];
  const allowedPositions = allowedPositionsByUnitId.get(node.id) ?? [];
  const memberNames = members.map(
    (assignment) =>
      employeeNameById.get(assignment.employee_id) ?? "Unknown employee",
  );

  return (
    <div className="flex min-w-max flex-col items-center">
      <div className="w-72 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:shadow-md">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-zinc-900 sm:text-lg">
            {node.name}
          </h3>
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700">
            {node.code}
          </span>
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
            {level?.name ?? "Unknown level"}
          </span>
        </div>

        <div className="mt-3 grid gap-2 text-sm text-zinc-600 sm:grid-cols-2">
          <p>
            Nhan su hien tai: <strong>{members.length}</strong>
          </p>
          <p>
            Chuc danh duoc phep: <strong>{allowedPositions.length}</strong>
          </p>
        </div>

        <div className="mt-3 text-sm text-zinc-600">
          <p className="font-medium text-zinc-700">Chuc danh hop le</p>
          {allowedPositions.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {allowedPositions.map((position) => (
                <span
                  key={`${node.id}-${position}`}
                  className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                >
                  {position}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 italic">Chua khai bao</p>
          )}
        </div>

        {memberNames.length > 0 ? (
          <div className="mt-3 text-sm text-zinc-600">
            <p className="font-medium text-zinc-700">Nhan su</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {memberNames.map((name) => (
                <li
                  key={`${node.id}-${name}`}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs"
                >
                  {name}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {node.children.length > 0 ? (
        <div className="mt-3 flex w-full flex-col items-center">
          <span className="h-6 w-px bg-zinc-300" />
          <div className="h-px w-[calc(100%-5rem)] bg-zinc-300" />
          <div className="mt-0.5 flex items-start justify-center gap-8">
            {node.children.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                <span className="h-6 w-px bg-zinc-300" />
                <UnitNode node={child} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PositionNode({ node }: { node: PositionTreeNode }) {
  const level = positionLevelsById.get(node.job_position_level_id);
  const holders = activeAssignments
    .filter((assignment) => assignment.job_position_id === node.id)
    .map(
      (assignment) =>
        employeeNameById.get(assignment.employee_id) ?? "Unknown employee",
    );

  return (
    <div className="flex min-w-max flex-col items-center">
      <div className="w-72 rounded-xl border border-indigo-200 bg-white p-4 shadow-sm transition hover:shadow-md">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-zinc-900 sm:text-lg">
            {node.name}
          </h3>
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {node.code}
          </span>
          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
            Cap {level?.level ?? "-"}
          </span>
          {node.is_manager ? (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
              Manager
            </span>
          ) : null}
        </div>

        <p className="mt-3 text-sm text-zinc-600">
          Nhan su dang giu vi tri: <strong>{holders.length}</strong>
        </p>

        {holders.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {holders.map((name) => (
              <li
                key={`${node.id}-${name}`}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700"
              >
                {name}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {node.children.length > 0 ? (
        <div className="mt-3 flex w-full flex-col items-center">
          <span className="h-6 w-px bg-zinc-300" />
          <div className="h-px w-[calc(100%-5rem)] bg-zinc-300" />
          <div className="mt-0.5 flex items-start justify-center gap-8">
            {node.children.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                <span className="h-6 w-px bg-zinc-300" />
                <PositionNode node={child} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CombinedPositionNode({
  node,
  holdersByPositionId,
}: {
  node: PositionTreeNode;
  holdersByPositionId: Map<string, string[]>;
}) {
  const seniority = positionLevelsById.get(node.job_position_level_id)?.level;
  const holders = holdersByPositionId.get(node.id) ?? [];

  return (
    <div className="flex min-w-max flex-col items-center">
      <div className="w-64 rounded-md border border-zinc-200 bg-white p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-zinc-900">
            {node.name}
          </span>
          <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
            L{seniority ?? "-"}
          </span>
          {node.is_manager ? (
            <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
              M
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[11px] text-zinc-600">
          So nguoi: {holders.length}
        </p>
        {holders.length > 0 ? (
          <ul className="mt-1 flex flex-wrap gap-1">
            {holders.map((name) => (
              <li
                key={`${node.id}-${name}`}
                className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-700"
              >
                {name}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {node.children.length > 0 ? (
        <div className="mt-2 flex w-full flex-col items-center">
          <span className="h-4 w-px bg-zinc-300" />
          <div className="h-px w-[calc(100%-3rem)] bg-zinc-300" />
          <div className="mt-0.5 flex items-start justify-center gap-4">
            {node.children.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                <span className="h-4 w-px bg-zinc-300" />
                <CombinedPositionNode
                  node={child}
                  holdersByPositionId={holdersByPositionId}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CombinedNode({ node }: { node: UnitTreeNode }) {
  const level = levelsById.get(node.organization_unit_level_id);
  const unitAssignments = assignmentsByUnitId.get(node.id) ?? [];
  const allowedPositionIds = allowedPositionIdsByUnitId.get(node.id) ?? [];
  const unitPositionTree = buildPositionTreeFromIds(allowedPositionIds);

  const holdersByPositionId = new Map<string, string[]>();
  for (const positionId of allowedPositionIds) {
    const holders = unitAssignments
      .filter((assignment) => assignment.job_position_id === positionId)
      .map(
        (assignment) =>
          employeeNameById.get(assignment.employee_id) ?? "Unknown employee",
      );
    holdersByPositionId.set(positionId, holders);
  }

  return (
    <div className="flex min-w-max flex-col items-center">
      <div className="w-104 rounded-xl border border-teal-200 bg-white p-4 shadow-sm transition hover:shadow-md">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-zinc-900 sm:text-lg">
            {node.name}
          </h3>
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700">
            {node.code}
          </span>
          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">
            {level?.name ?? "Unknown level"}
          </span>
        </div>

        <p className="mt-2 text-sm text-zinc-600">
          Nhan su hien tai: <strong>{unitAssignments.length}</strong>
        </p>

        {allowedPositionIds.length > 0 ? (
          <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <p className="text-sm font-medium text-zinc-700">
              Cay job position trong don vi
            </p>
            <div className="mt-2 overflow-x-auto">
              <div className="flex min-w-max justify-center">
                {unitPositionTree.map((positionNode) => (
                  <CombinedPositionNode
                    key={`${node.id}-${positionNode.id}`}
                    node={positionNode}
                    holdersByPositionId={holdersByPositionId}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {node.children.length > 0 ? (
        <div className="mt-3 flex w-full flex-col items-center">
          <span className="h-6 w-px bg-zinc-300" />
          <div className="h-px w-[calc(100%-5rem)] bg-zinc-300" />
          <div className="mt-0.5 flex items-start justify-center gap-8">
            {node.children.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                <span className="h-6 w-px bg-zinc-300" />
                <CombinedNode node={child} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function Home() {
  const tree = buildTree(organizationUnits as OrganizationUnit[]);
  const positionTree = buildPositionTree(jobPositions as JobPosition[]);
  const totalUnits = organizationUnits.length;
  const totalEmployees = employees.length;
  const totalAssignments = activeAssignments.length;

  return (
    <main className="min-h-screen bg-linear-to-b from-zinc-50 to-white px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">
            So do co cau to chuc
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Du lieu duoc doc truc tiep tu thu muc <code>src/database</code>.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-zinc-50 p-3">
              <p className="text-xs text-zinc-500">Tong don vi</p>
              <p className="text-xl font-semibold text-zinc-900">
                {totalUnits}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-3">
              <p className="text-xs text-zinc-500">Tong nhan su</p>
              <p className="text-xl font-semibold text-zinc-900">
                {totalEmployees}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-3">
              <p className="text-xs text-zinc-500">Phan cong hien hanh</p>
              <p className="text-xl font-semibold text-zinc-900">
                {totalAssignments}
              </p>
            </div>
          </div>
        </header>

        <section className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex min-w-max justify-center">
            {tree.map((node) => (
              <UnitNode key={node.id} node={node} />
            ))}
          </div>
        </section>

        <section className="space-y-3 overflow-x-auto rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900">
              So do chuc danh
            </h2>
            <p className="text-sm text-zinc-600">
              Node duoc ve theo <code>job_position</code>, sap theo cap do
              seniority.
            </p>
          </div>
          <div className="flex min-w-max justify-center">
            {positionTree.map((node) => (
              <PositionNode key={node.id} node={node} />
            ))}
          </div>
        </section>

        <section className="space-y-3 overflow-x-auto rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900">
              So do ket hop
            </h2>
            <p className="text-sm text-zinc-600">
              Mot node la <code>organization_unit</code>, ben trong node hien
              thi cac <code>job_position</code> va nhan su dang giu vi tri do.
            </p>
          </div>
          <div className="flex min-w-max justify-center">
            {tree.map((node) => (
              <CombinedNode key={`combined-${node.id}`} node={node} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
