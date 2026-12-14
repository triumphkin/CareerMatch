import type { Metadata } from "next";
import { Evaluation } from "@/features/evaluation/evaluation";
import { evaluationData } from "@/features/evaluation/data";

export const metadata: Metadata = { title: "Evaluation | CareerMatch" };

export default function EvaluationPage() {
  return <Evaluation data={evaluationData()} />;
}
