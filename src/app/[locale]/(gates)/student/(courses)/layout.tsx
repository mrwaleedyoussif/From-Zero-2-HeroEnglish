import { Accommodations } from "@/features/learning/components/accommodations";
import { GateLayout } from "@/gates/components/gate-layout";
import { studentGate } from "@/gates/student.config";

/**
 * Courses, units and tests. Staff who recommend them (lessons:assign) keep their own menu and
 * look here, so opening a department from the teacher's menu stays in "Teaching".
 */
export default function Layout({ children, params }: LayoutProps<"/[locale]/student">) {
  return (
    <GateLayout gate={studentGate} params={params} staffShell="lessons:assign">
      <Accommodations>{children}</Accommodations>
    </GateLayout>
  );
}
