import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProblemEditor from "@/components/features/solve/ProblemEditor";
import {
  JUDGE_NAME,
  catalogHref,
  fetchProblem,
  parseCatalogQuery,
  problemId,
  solveHref,
} from "@/lib/catalog";
import { appPageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ judge: string; contestId: string; index: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const problem = (await fetchProblem(await params)) ?? notFound();
  const id = `${JUDGE_NAME[problem.judge]} ${problemId(problem)}`;
  // not indexed: the statement belongs to the judge, and so does the search
  return appPageMetadata(solveHref(problem), {
    title: `${problem.name}, ${id}`,
    description: `Read ${problem.name} (${id}), write your code and run it on the samples without leaving the site.`,
  });
}

/** One problem of the catalogue in the solve workspace, on the whole window. */
export default async function Page({ params, searchParams }: Props) {
  const problem = (await fetchProblem(await params)) ?? notFound();
  return (
    <ProblemEditor
      problem={problem}
      back={`${catalogHref(parseCatalogQuery(await searchParams))}#results`}
    />
  );
}
