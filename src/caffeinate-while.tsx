import { Action, ActionPanel, Icon, List } from "@raycast/api";
import { execFile } from "node:child_process";
import { useEffect, useState } from "react";
import { promisify } from "node:util";

import { startAndReport } from "./lib/actions";
import type { DisplayMode } from "./lib/model";
import { parsePs, type ProcessInfo } from "./lib/processes";

const execFileAsync = promisify(execFile);

/** The `ps` calls that build the listing show up in it themselves. */
const OWN_PS = /^(\/bin\/)?ps -xww -o pid=,/;

/** Two calls, because `comm` and `command` can each only be parsed as the last column. */
async function listProcesses(): Promise<ProcessInfo[]> {
  const [comm, command] = await Promise.all([
    execFileAsync("/bin/ps", ["-xww", "-o", "pid=,comm="]),
    execFileAsync("/bin/ps", ["-xww", "-o", "pid=,command="]),
  ]);
  return parsePs(comm.stdout, command.stdout, { excludeCommand: OWN_PS });
}

export default function Command() {
  const [processes, setProcesses] = useState<ProcessInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    listProcesses()
      .then(setProcesses)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setIsLoading(false));
  }, []);

  const watch = (process: ProcessInfo, display: DisplayMode) =>
    startAndReport({ watched: { pid: process.pid, name: process.name }, display });

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Filter by name, PID or command line…">
      {error ? <List.EmptyView title="Process list unavailable" description={error} /> : null}
      {processes.map((process) => (
        <List.Item
          key={process.pid}
          title={process.name}
          subtitle={process.command}
          keywords={[String(process.pid)]}
          accessories={[{ text: String(process.pid) }]}
          actions={
            <ActionPanel>
              <Action
                title="Keep Awake While It Runs, Display Auto"
                icon={Icon.Eye}
                onAction={() => watch(process, "auto")}
              />
              <Action
                title="Keep Awake While It Runs, Display Off"
                icon={Icon.EyeDisabled}
                shortcut={{ modifiers: ["cmd"], key: "return" }}
                onAction={() => watch(process, "off")}
              />
              <Action
                title="Keep Awake While It Runs, Display On"
                icon={Icon.Sun}
                shortcut={{ modifiers: ["opt"], key: "return" }}
                onAction={() => watch(process, "on")}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
