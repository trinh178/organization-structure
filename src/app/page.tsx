"use client";

import { useState } from "react";

import employeeAssignments from "@/database/employee_assignments.json";
import employees from "@/database/employees.json";
import jobPositionLevels from "@/database/job_position_levels.json";
import jobPositions from "@/database/job_positions.json";
import organizationUnitJobPositions from "@/database/organization_unit_job_positions.json";
import organizationUnitLevels from "@/database/organization_unit_levels.json";
import organizationUnits from "@/database/organization_units.json";

type OrganizationUnit = {
  id: string;
  name: string;
  code: string;
  organization_unit_level_id: string;
  organization_unit_parent_id: string | null;
  is_deleted: boolean;
};

type OrganizationUnitLevel = {
  id: string;
  name: string;
  level: number;
  is_deleted: boolean;
};

type JobPosition = {
  id: string;
  name: string;
  code: string;
  job_position_level_id: string;
  is_deleted: boolean;
};

type JobPositionLevel = {
  id: string;
  name: string;
  level: number;
  is_deleted: boolean;
};

type Employee = {
  id: string;
  fullname: string;
  avatar: string;
};

type EmployeeAssignment = {
  employee_id: string;
  organization_unit_id: string;
  job_position_id: string;
  is_primary: boolean;
  end_date: string | null;
  is_deleted: boolean;
};

type OrganizationUnitJobPosition = {
  organization_unit_id: string;
  job_position_id: string;
  is_deleted: boolean;
};

type JobPositionTreeNode = {
  id: string;
  name: string;
  code: string;
  level: number;
  levelName: string;
  employees: Employee[];
  children: JobPositionTreeNode[];
};

type OrganizationUnitTreeNode = {
  id: string;
  name: string;
  code: string;
  level: number;
  levelName: string;
  jobPositionRoots: JobPositionTreeNode[];
  children: OrganizationUnitTreeNode[];
};

const organizationUnitLevelColorMap: Record<
  number,
  {
    container: string;
    levelBadge: string;
    levelNameBadge: string;
    title: string;
    subtitle: string;
    sectionBorder: string;
    sectionTitle: string;
  }
> = {
  1: {
    container: "border-violet-300 bg-violet-50",
    levelBadge: "bg-violet-100 text-violet-800",
    levelNameBadge: "border-violet-200 text-violet-700",
    title: "text-violet-950",
    subtitle: "text-violet-700",
    sectionBorder: "border-violet-200",
    sectionTitle: "text-violet-800",
  },
  2: {
    container: "border-sky-300 bg-sky-50",
    levelBadge: "bg-sky-100 text-sky-800",
    levelNameBadge: "border-sky-200 text-sky-700",
    title: "text-sky-950",
    subtitle: "text-sky-700",
    sectionBorder: "border-sky-200",
    sectionTitle: "text-sky-800",
  },
  3: {
    container: "border-emerald-300 bg-emerald-50",
    levelBadge: "bg-emerald-100 text-emerald-800",
    levelNameBadge: "border-emerald-200 text-emerald-700",
    title: "text-emerald-950",
    subtitle: "text-emerald-700",
    sectionBorder: "border-emerald-200",
    sectionTitle: "text-emerald-800",
  },
  4: {
    container: "border-amber-300 bg-amber-50",
    levelBadge: "bg-amber-100 text-amber-800",
    levelNameBadge: "border-amber-200 text-amber-700",
    title: "text-amber-950",
    subtitle: "text-amber-700",
    sectionBorder: "border-amber-200",
    sectionTitle: "text-amber-800",
  },
};

function getOrganizationUnitLevelColors(level: number) {
  return (
    organizationUnitLevelColorMap[level] ?? {
      container: "border-slate-300 bg-slate-50",
      levelBadge: "bg-slate-100 text-slate-800",
      levelNameBadge: "border-slate-200 text-slate-700",
      title: "text-slate-950",
      subtitle: "text-slate-700",
      sectionBorder: "border-slate-200",
      sectionTitle: "text-slate-800",
    }
  );
}

function buildJobPositionTreeForUnit(
  unitId: string,
  unitJobPositions: OrganizationUnitJobPosition[],
  activeJobPositions: JobPosition[],
  activeJobPositionLevels: JobPositionLevel[],
  activeAssignments: EmployeeAssignment[],
  allEmployees: Employee[],
): JobPositionTreeNode[] {
  const positionById = new Map(activeJobPositions.map((position) => [position.id, position]));
  const levelById = new Map(activeJobPositionLevels.map((level) => [level.id, level]));
  const employeeById = new Map(allEmployees.map((employee) => [employee.id, employee]));

  const assignedPositionIds = unitJobPositions
    .filter((item) => item.organization_unit_id === unitId)
    .map((item) => item.job_position_id)
    .filter((positionId) => positionById.has(positionId));

  const uniquePositionIds = Array.from(new Set(assignedPositionIds));
  const nodesById = new Map<string, JobPositionTreeNode>();

  uniquePositionIds.forEach((positionId) => {
    const position = positionById.get(positionId);
    if (!position) return;

    const levelInfo = levelById.get(position.job_position_level_id);
    const level = levelInfo?.level ?? 999;
    const levelName = levelInfo?.name ?? "Unknown";

    const employeesInPosition = activeAssignments
      .filter(
        (assignment) =>
          assignment.organization_unit_id === unitId && assignment.job_position_id === positionId,
      )
      .map((assignment) => employeeById.get(assignment.employee_id))
      .filter((employee): employee is Employee => Boolean(employee));

    nodesById.set(positionId, {
      id: position.id,
      name: position.name,
      code: position.code,
      level,
      levelName,
      employees: employeesInPosition,
      children: [],
    });
  });

  const orderedNodes = Array.from(nodesById.values()).sort((a, b) => a.level - b.level);
  const roots: JobPositionTreeNode[] = [];

  for (const node of orderedNodes) {
    let parent: JobPositionTreeNode | undefined;
    for (let i = orderedNodes.length - 1; i >= 0; i -= 1) {
      const candidate = orderedNodes[i];
      if (candidate.level < node.level) {
        if (!parent || candidate.level > parent.level) {
          parent = candidate;
        }
      }
    }

    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function buildOrganizationUnitTree(): OrganizationUnitTreeNode[] {
  const activeOrganizationUnits = (organizationUnits as OrganizationUnit[]).filter(
    (item) => !item.is_deleted,
  );
  const activeOrganizationUnitLevels = (organizationUnitLevels as OrganizationUnitLevel[]).filter(
    (item) => !item.is_deleted,
  );
  const activeJobPositions = (jobPositions as JobPosition[]).filter((item) => !item.is_deleted);
  const activeJobPositionLevels = (jobPositionLevels as JobPositionLevel[]).filter(
    (item) => !item.is_deleted,
  );
  const activeAssignments = (employeeAssignments as EmployeeAssignment[]).filter(
    (item) => !item.is_deleted && item.is_primary && !item.end_date,
  );
  const activeUnitJobPositions = (organizationUnitJobPositions as OrganizationUnitJobPosition[]).filter(
    (item) => !item.is_deleted,
  );
  const allEmployees = employees as Employee[];

  const unitLevelById = new Map(activeOrganizationUnitLevels.map((level) => [level.id, level]));
  const nodesById = new Map<string, OrganizationUnitTreeNode>();

  activeOrganizationUnits.forEach((unit) => {
    const levelInfo = unitLevelById.get(unit.organization_unit_level_id);
    nodesById.set(unit.id, {
      id: unit.id,
      name: unit.name,
      code: unit.code,
      level: levelInfo?.level ?? 999,
      levelName: levelInfo?.name ?? "Unknown",
      jobPositionRoots: buildJobPositionTreeForUnit(
        unit.id,
        activeUnitJobPositions,
        activeJobPositions,
        activeJobPositionLevels,
        activeAssignments,
        allEmployees,
      ),
      children: [],
    });
  });

  const roots: OrganizationUnitTreeNode[] = [];

  activeOrganizationUnits.forEach((unit) => {
    const currentNode = nodesById.get(unit.id);
    if (!currentNode) return;

    if (unit.organization_unit_parent_id && nodesById.has(unit.organization_unit_parent_id)) {
      const parentNode = nodesById.get(unit.organization_unit_parent_id);
      parentNode?.children.push(currentNode);
    } else {
      roots.push(currentNode);
    }
  });

  const sortOrganizationTree = (nodes: OrganizationUnitTreeNode[]) => {
    nodes.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "vi"));
    nodes.forEach((node) => sortOrganizationTree(node.children));
  };
  sortOrganizationTree(roots);

  return roots;
}

function JobPositionCard({ node }: { node: JobPositionTreeNode }) {
  return (
    <div className="w-[220px] rounded-md border border-gray-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-700">
          Level {node.level}
        </span>
        <span className="inline-flex items-center rounded-full border border-gray-200 px-2 py-0.5 text-[10px] text-gray-600">
          {node.levelName}
        </span>
      </div>
      <p className="text-sm font-semibold text-gray-900">{node.name}</p>
      <p className="text-xs text-gray-500">
        {node.code}
      </p>

      <ul className="mt-2 space-y-1">
        {node.employees.length > 0 ? (
          node.employees.map((employee) => (
            <li key={employee.id} className="flex items-center gap-2 text-xs text-gray-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={employee.avatar}
                alt={employee.fullname}
                className="h-5 w-5 rounded-full border border-gray-200 object-cover"
              />
              <span>{employee.fullname}</span>
            </li>
          ))
        ) : (
          <li className="text-xs text-gray-400">Chưa có nhân sự</li>
        )}
      </ul>
    </div>
  );
}

function JobPositionChartNode({ node }: { node: JobPositionTreeNode }) {
  const hasChildren = node.children.length > 0;

  return (
    <div className="inline-flex flex-col items-center">
      <JobPositionCard node={node} />

      {hasChildren && (
        <>
          <div className="h-4 w-px bg-gray-300" />
          <div className="relative pt-4">
            <div className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-gray-300" />
            {node.children.length > 1 && (
              <div className="absolute left-[6rem] right-[6rem] top-0 h-px bg-gray-300" />
            )}
            <div className="flex items-start justify-center gap-4 px-3">
              {node.children.map((childNode) => (
                <div key={childNode.id} className="relative pt-4">
                  <div className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-gray-300" />
                  <JobPositionChartNode node={childNode} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function JobPositionTree({ nodes }: { nodes: JobPositionTreeNode[] }) {
  if (nodes.length === 0) return <p className="text-xs text-gray-500">Chưa có job position</p>;

  return (
    <div className="flex min-w-fit items-start justify-center gap-4 pb-2">
      {nodes.map((node) => (
        <JobPositionChartNode key={node.id} node={node} />
      ))}
    </div>
  );
}

function OrganizationUnitCard({ node }: { node: OrganizationUnitTreeNode }) {
  const [isJobPositionVisible, setIsJobPositionVisible] = useState(true);
  const colors = getOrganizationUnitLevelColors(node.level);

  return (
    <div
      className={`inline-block min-w-[320px] w-fit rounded-xl border p-4 shadow-sm ${colors.container}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${colors.levelBadge}`}
        >
          Level {node.level}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] ${colors.levelNameBadge}`}
        >
          {node.levelName}
        </span>
      </div>
      <p className={`text-base font-semibold ${colors.title}`}>{node.name}</p>
      <p className={`text-xs ${colors.subtitle}`}>{node.code}</p>

      <div className={`mt-4 border-t pt-3 ${colors.sectionBorder}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className={`text-xs font-semibold uppercase tracking-wide ${colors.sectionTitle}`}>
            Job Positions
          </p>
          <button
            type="button"
            onClick={() => setIsJobPositionVisible((prev) => !prev)}
            className="rounded border border-gray-300 bg-white px-2 py-1 text-[10px] font-semibold text-gray-700 hover:bg-gray-50"
          >
            {isJobPositionVisible ? "Ẩn job position" : "Hiển thị job position"}
          </button>
        </div>
        {isJobPositionVisible && <JobPositionTree nodes={node.jobPositionRoots} />}
      </div>
    </div>
  );
}

function OrganizationChartNode({ node }: { node: OrganizationUnitTreeNode }) {
  const hasChildren = node.children.length > 0;

  return (
    <div className="inline-flex flex-col items-center">
      <OrganizationUnitCard node={node} />

      {hasChildren && (
        <>
          <div className="h-6 w-px bg-sky-300" />
          <div className="relative pt-6">
            <div className="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-sky-300" />
            {node.children.length > 1 && (
              <div className="absolute left-[10rem] right-[10rem] top-0 h-px bg-sky-300" />
            )}
            <div className="flex items-start justify-center gap-10 px-4">
              {node.children.map((childNode) => (
                <div key={childNode.id} className="relative pt-6">
                  <div className="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-sky-300" />
                  <OrganizationChartNode node={childNode} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function OrganizationUnitTree({ nodes }: { nodes: OrganizationUnitTreeNode[] }) {
  return (
    <div className="flex min-w-fit items-start justify-center gap-12 px-4 pb-4">
      {nodes.map((node) => (
        <OrganizationChartNode key={node.id} node={node} />
      ))}
    </div>
  );
}

export default function Page() {
  const organizationTree = buildOrganizationUnitTree();

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <h1 className="mb-5 text-2xl font-bold text-gray-900">Organization Structure Tree View</h1>
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <OrganizationUnitTree nodes={organizationTree} />
      </div>
    </main>
  );
}
