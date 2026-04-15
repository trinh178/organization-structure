import React from "react";
import organizationUnits from "@/database/organization_units.json";
import employees from "@/database/employees.json";
import employeeAssignments from "@/database/employee_assignments.json";
import jobPositions from "@/database/job_positions.json";

interface OrganizationUnit {
  id: string;
  name: string;
  code: string;
  organization_unit_parent_id: string | null;
}

interface Employee {
  id: string;
  fullname: string;
  avatar: string;
}

interface EmployeeAssignment {
  id: string;
  employee_id: string;
  organization_unit_id: string;
  job_position_id: string;
  is_primary: boolean;
  end_date: string | null;
}

interface JobPosition {
  id: string;
  name: string;
  code: string;
  is_manager: boolean;
}

interface TreeNodeProps {
  unit: OrganizationUnit;
  level: number;
  employeeMap: Map<string, Employee>;
  assignmentsByUnit: Map<string, EmployeeAssignment[]>;
  jobPositionMap: Map<string, JobPosition>;
  allUnits: OrganizationUnit[];
}

const TreeNode: React.FC<TreeNodeProps> = ({
  unit,
  level,
  employeeMap,
  assignmentsByUnit,
  jobPositionMap,
  allUnits,
}) => {
  const children = allUnits.filter(
    (u) => u.organization_unit_parent_id === unit.id,
  );
  const unitAssignments = assignmentsByUnit.get(unit.id) || [];
  const activeAssignments = unitAssignments.filter(
    (a) => a.end_date === null || new Date(a.end_date) > new Date(),
  );

  const getBackgroundColor = () => {
    const colors = [
      "bg-blue-100 border-blue-300",
      "bg-green-100 border-green-300",
      "bg-purple-100 border-purple-300",
      "bg-orange-100 border-orange-300",
    ];
    return colors[level % colors.length];
  };

  const getTextColor = () => {
    const colors = [
      "text-blue-900",
      "text-green-900",
      "text-purple-900",
      "text-orange-900",
    ];
    return colors[level % colors.length];
  };

  const getBadgeColor = () => {
    const colors = [
      "bg-blue-600",
      "bg-green-600",
      "bg-purple-600",
      "bg-orange-600",
    ];
    return colors[level % colors.length];
  };

  return (
    <div className="flex flex-col items-center">
      {/* Unit Card */}
      <div
        className={`${getBackgroundColor()} border-2 rounded-lg p-4 shadow-md hover:shadow-lg transition-shadow w-64 relative`}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className={`text-base font-bold ${getTextColor()}`}>
            {unit.name}
          </h3>
          <span
            className={`${getBadgeColor()} text-white px-2 py-1 rounded-full text-xs font-mono`}
          >
            {unit.code}
          </span>
        </div>

        {/* Employee Count */}
        {activeAssignments.length > 0 && (
          <div className={`text-xs ${getTextColor()} mb-3 font-semibold`}>
            👥 {activeAssignments.length} nhân viên
          </div>
        )}

        {/* Employees List */}
        {activeAssignments.length > 0 && (
          <div className="bg-white rounded-lg p-2 border border-gray-200 mb-3 max-h-48 overflow-y-auto">
            <div className="text-xs font-semibold text-gray-700 mb-2">
              Nhân viên:
            </div>
            <ul className="space-y-1">
              {activeAssignments.map((assignment) => {
                const employee = employeeMap.get(assignment.employee_id);
                const position = jobPositionMap.get(assignment.job_position_id);
                return (
                  <li
                    key={assignment.id}
                    className="flex items-center justify-between text-xs bg-gray-50 p-1 rounded border border-gray-200"
                  >
                    <div className="flex items-center gap-1 flex-1">
                      {employee?.avatar && (
                        <img
                          src={employee.avatar}
                          alt={employee?.fullname}
                          className="w-4 h-4 rounded-full object-cover"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-gray-800 truncate">
                          {employee?.fullname}
                        </div>
                        <div className="text-xs text-gray-600 truncate">
                          {position?.name}
                        </div>
                      </div>
                    </div>
                    {position?.is_manager && (
                      <span className="bg-yellow-200 text-yellow-800 px-1 py-0.5 rounded text-xs font-bold ml-1 shrink-0">
                        Q.Lý
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {activeAssignments.length === 0 && (
          <div className="text-xs text-gray-500 italic">Chưa có nhân viên</div>
        )}
      </div>

      {/* Children Units */}
      {children.length > 0 && (
        <div className="relative mt-6">
          {/* Vertical line from parent to children */}
          <div
            className="absolute top-0 left-1/2 w-0.5 bg-gray-400"
            style={{
              height: "24px",
              transform: "translateX(-50%)",
              top: "-24px",
            }}
          ></div>

          {/* Horizontal line connecting children */}
          <div className="flex gap-6">
            {children.map((child, index) => (
              <div
                key={child.id}
                className="relative flex flex-col items-center"
              >
                {/* Horizontal line to child */}
                <div
                  className="absolute bg-gray-400"
                  style={{
                    height: "2px",
                    width: "24px",
                    top: "-24px",
                    left: "50%",
                    transform: "translateX(-50%)",
                  }}
                ></div>
                {/* Vertical line down from horizontal line */}
                <div
                  className="absolute bg-gray-400"
                  style={{
                    width: "2px",
                    height: "24px",
                    top: "-24px",
                    left: "50%",
                    transform: "translateX(-50%)",
                  }}
                ></div>

                <TreeNode
                  unit={child}
                  level={level + 1}
                  employeeMap={employeeMap}
                  assignmentsByUnit={assignmentsByUnit}
                  jobPositionMap={jobPositionMap}
                  allUnits={allUnits}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default function OrganizationTreeView() {
  // Create maps for efficient lookup
  const employeeMap = new Map(employees.map((e) => [e.id, e]));
  const jobPositionMap = new Map(jobPositions.map((jp) => [jp.id, jp]));

  // Group assignments by organization unit
  const assignmentsByUnit = new Map<string, EmployeeAssignment[]>();
  employeeAssignments.forEach((assignment) => {
    if (!assignmentsByUnit.has(assignment.organization_unit_id)) {
      assignmentsByUnit.set(assignment.organization_unit_id, []);
    }
    assignmentsByUnit.get(assignment.organization_unit_id)?.push(assignment);
  });

  // Find root unit (no parent)
  const rootUnit = (organizationUnits as OrganizationUnit[]).find(
    (u) => u.organization_unit_parent_id === null,
  );

  if (!rootUnit) {
    return <div className="p-4 text-red-600">Không tìm thấy đơn vị gốc</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div>
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            🏢 Cơ Cấu Tổ Chức Hàng Ngang
          </h1>
          <p className="text-gray-600">
            Biểu đồ tổ chức theo chiều ngang với thông tin nhân viên
          </p>
        </div>

        {/* Tree View Container with Horizontal Scroll */}
        <div
          className="bg-white rounded-xl shadow-xl p-12 overflow-x-auto overflow-y-auto"
          style={{ maxHeight: "calc(100vh - 250px)" }}
        >
          <div className="inline-block">
            <TreeNode
              unit={rootUnit}
              level={0}
              employeeMap={employeeMap}
              assignmentsByUnit={assignmentsByUnit}
              jobPositionMap={jobPositionMap}
              allUnits={organizationUnits as OrganizationUnit[]}
            />
          </div>
        </div>

        {/* Footer Statistics */}
        <div className="mt-8 grid grid-cols-3 gap-4">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-3xl font-bold text-blue-600">
              {organizationUnits.length}
            </div>
            <div className="text-gray-600">Đơn vị tổ chức</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-3xl font-bold text-green-600">
              {employees.length}
            </div>
            <div className="text-gray-600">Nhân viên</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-3xl font-bold text-purple-600">
              {jobPositions.length}
            </div>
            <div className="text-gray-600">Vị trí công việc</div>
          </div>
        </div>
      </div>
    </div>
  );
}
