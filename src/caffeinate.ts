import type { LaunchProps } from "@raycast/api";

import { startFromArguments } from "./lib/actions";

export default async function Command(props: LaunchProps<{ arguments: { duration?: string; display?: string } }>) {
  await startFromArguments(props.arguments);
}
