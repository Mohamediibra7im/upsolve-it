import type { Metadata } from "next";
import PublicProfilePage, {
  generateMetadata as metadataAt,
} from "../../[handle]/page";

type Props = { params: Promise<{ handle: string }> };

/** The page at /u/<handle>, found by an AtCoder handle instead. */
const at = async ({ params }: Props) => ({
  handle: `atcoder/${(await params).handle}`,
});

export const generateMetadata = (props: Props): Promise<Metadata> =>
  metadataAt({ params: at(props) });

export default function AtcoderProfilePage(props: Props) {
  return <PublicProfilePage params={at(props)} />;
}
