import { Accommodations } from "@/features/learning/components/accommodations";
import { GateLayout } from "@/gates/components/gate-layout";
import { studentGate } from "@/gates/student.config";

/** The learner's own pages: always the learners' menu and look. */
export default function Layout({ children, params }: LayoutProps<"/[locale]/student">) {
  return (
    <GateLayout gate={studentGate} params={params}>
      <Accommodations>{children}</Accommodations>
    </GateLayout>
  );
}
