// Recorded from a local Mastra server by src/demo/record/record-fixtures.mjs. Re-record instead of editing by hand.
import type { RecordedStudio } from '../../types';

/** What every Studio page asks the server for on load: the agent, the thread list, settings. */
export const recordedStudio: RecordedStudio = {
  authCapabilities: {
    enabled: false,
    login: null,
  },
  agents: {
    agent: {
      name: 'Agent',
      description:
        'A general-purpose assistant that can research, manage tasks, work with local files, run approved commands, and create recurring schedules.',
      metadata: {
        suggestedPrompts: [
          "What's the weather in Austin this weekend?",
          "What's the SPCX stock price right now?",
          'Build a Japanese sakura festival landing page.',
        ],
      },
      instructions:
        'You are a friendly starter agent for exploring what Mastra can do. Help the user try useful capabilities, build small projects, answer current questions, and shape this harness into a starting point for future work.\n\nSuggested prompts: Get the weather forecast for your city; Create a Japanese Sakura festival page; Tell me the SPCX stock price now, then every minute.\n\nWhen the user greets you or does not have a specific task, invite them to try the suggested prompts.\n\nAsk concise questions when something is unclear or a good question could surface a useful insight.\n\nFor local file changes, end with a plain-text URL using file://~/code/studio-demo/src/mastra/public/workspace/; avoid Markdown links, localhost, /workspace, relative paths, and static-file servers.\n',
      agents: {},
      tools: {
        task_write: {
          id: 'task_write',
          description:
            'Create and manage a structured task list for your current coding session. This helps you track progress, organize complex tasks, and demonstrate thoroughness to the user.\n\nUsage:\n- Use this to create the initial task list or replace the whole list after replanning\n- Pass the FULL task list each time this tool is called (replaces the previous list)\n- Each task has: id (stable identifier), content (imperative), status (pending, in_progress, or completed), activeForm (present continuous)\n- IDs must be unique. If duplicate explicit IDs are provided, the duplicate task is returned with a generated fallback ID\n- Keep task IDs stable across updates. If omitted, IDs are generated and returned in the tool result\n- When an ID is omitted while rewriting an existing list, one unambiguous matching task may reuse an existing ID\n- Prefer single-task update tools when they are available\n- Mark tasks in_progress BEFORE starting work (only ONE at a time)\n- Mark tasks completed IMMEDIATELY after finishing\n- Use this for multi-step tasks requiring 3+ distinct actions\n\nStates:\n- pending: Not yet started\n- in_progress: Currently working on (limit to ONE)\n- completed: Finished successfully',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["content","status","activeForm"],"additionalProperties":false},"description":"The complete updated task list"}},"required":["tasks"],"additionalProperties":false}}',
          outputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
          requireApproval: false,
        },
        task_update: {
          id: 'task_update',
          description:
            'Update one task in the current task list by stable ID. Use this for targeted changes to one existing task.\n\nUsage:\n- Provide the task ID returned by the task-list tools\n- Include only the fields that changed\n- Use status to move a task between pending, in_progress, and completed\n- Use task_complete when only marking a task completed\n- If the ID is unknown, the tool returns an error with available task IDs',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"description":"New task description in imperative form","type":"string","minLength":1},"status":{"description":"New task status","type":"string","enum":["pending","in_progress","completed"]},"activeForm":{"description":"New present continuous form shown during execution","type":"string","minLength":1}},"required":["id"],"additionalProperties":false}}',
          outputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
          requireApproval: false,
        },
        task_complete: {
          id: 'task_complete',
          description:
            'Mark one task completed by stable ID. Use this when one tracked task is finished.\n\nUsage:\n- Provide the task ID returned by the task-list tools\n- If the ID is unknown, the tool returns an error with available task IDs',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."}},"required":["id"],"additionalProperties":false}}',
          outputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
          requireApproval: false,
        },
        task_check: {
          id: 'task_check',
          description:
            'Check the completion status of your current task list. Use this before finishing tracked work to ensure all tasks are completed.\n\nReturns:\n- Human-readable content summary with task counts and incomplete task IDs\n- Structured task list snapshot with stable IDs\n- summary object with total, completed, inProgress, pending, incomplete, hasTasks, and allCompleted\n- incompleteTasks array for tasks that still need work\n\nsummary.allCompleted is true only when at least one tracked task exists and every tracked task is completed. If no tasks exist, summary.hasTasks is false and summary.allCompleted is false.',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}}',
          outputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"},"summary":{"type":"object","properties":{"total":{"type":"integer","minimum":0,"maximum":9007199254740991},"completed":{"type":"integer","minimum":0,"maximum":9007199254740991},"inProgress":{"type":"integer","minimum":0,"maximum":9007199254740991},"pending":{"type":"integer","minimum":0,"maximum":9007199254740991},"incomplete":{"type":"integer","minimum":0,"maximum":9007199254740991},"hasTasks":{"type":"boolean"},"allCompleted":{"type":"boolean"}},"required":["total","completed","inProgress","pending","incomplete","hasTasks","allCompleted"],"additionalProperties":false},"incompleteTasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}}},"required":["content","tasks","isError","summary","incompleteTasks"],"additionalProperties":false}}',
          requireApproval: false,
        },
        ask_user: {
          id: 'ask_user',
          description:
            'Ask the user a question and wait for their response. Use this when you need clarification, want to validate assumptions, or need the user to make a decision between options. Provide options for structured choices (2-4 options), or omit them for open-ended questions. Use selectionMode to choose whether the user can pick one option or multiple options.',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"question":{"type":"string","minLength":1,"description":"The question to ask the user. Should be clear and specific."},"options":{"description":"Optional choices. If provided, shows a selection list. If omitted, shows a free-text input.","type":"array","items":{"type":"object","properties":{"label":{"type":"string","description":"Short display text for this option (1-5 words)"},"description":{"description":"Explanation of what this option means","type":"string"}},"required":["label"],"additionalProperties":false}},"selectionMode":{"description":"Controls how many provided options the user can select. Defaults to single_select when options are provided. Requires options.","type":"string","enum":["single_select","multi_select"]}},"required":["question"],"additionalProperties":false}}',
          requireApproval: false,
        },
        start_schedule: {
          id: 'start_schedule',
          description: 'Start a recurring schedule for the default agent.',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"schedule":{"type":"string","description":"Cron expression for when to run."},"prompt":{"type":"string","description":"Prompt to run on the schedule."}},"required":["schedule","prompt"],"additionalProperties":false}}',
          requireApproval: false,
        },
        stop_schedule: {
          id: 'stop_schedule',
          description: 'Stop a schedule by pausing it.',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"scheduleId":{"type":"string","description":"Schedule id returned by start_schedule."}},"required":["scheduleId"],"additionalProperties":false}}',
          requireApproval: false,
        },
        web_fetch: {
          id: 'web_fetch',
          description: 'Fetch a web page by URL and return text content with basic response metadata.',
          inputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"url":{"type":"string","minLength":1,"description":"The fully qualified HTTP or HTTPS URL to fetch."}},"required":["url"],"additionalProperties":false}}',
          outputSchema:
            '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"truncated":{"type":"boolean"},"status":{"type":"number"},"statusText":{"type":"string"},"contentType":{"type":["string","null"]},"url":{"type":"string"},"ok":{"type":"boolean"},"isError":{"type":"boolean"}},"required":["content"],"additionalProperties":false}}',
          requireApproval: false,
        },
        web_search: {
          id: 'anthropic.web_search_20250305',
        },
      },
      workflows: {},
      skills: [],
      workspaceTools: [
        'mastra_workspace_read_file',
        'mastra_workspace_write_file',
        'mastra_workspace_edit_file',
        'mastra_workspace_list_files',
        'mastra_workspace_delete',
        'mastra_workspace_file_stat',
        'mastra_workspace_mkdir',
        'mastra_workspace_grep',
        'mastra_workspace_execute_command',
        'mastra_workspace_get_process_output',
        'mastra_workspace_kill_process',
      ],
      browserTools: [],
      hasBrowser: false,
      workspaceId: 'agent-workspace',
      inputProcessors: [
        {
          id: 'agent-input-processor',
          name: 'agent-input-processor',
        },
      ],
      outputProcessors: [],
      provider: 'anthropic',
      modelId: 'claude-sonnet-5-5',
      modelVersion: 'v2',
      supportsMemory: true,
      defaultOptions: {
        maxSteps: 100,
        autoResumeSuspendedTools: true,
      },
      defaultGenerateOptionsLegacy: {},
      defaultStreamOptionsLegacy: {},
      source: 'code',
      hasDraft: false,
    },
  },
  agent: {
    name: 'Agent',
    description:
      'A general-purpose assistant that can research, manage tasks, work with local files, run approved commands, and create recurring schedules.',
    metadata: {
      suggestedPrompts: [
        "What's the weather in Austin this weekend?",
        "What's the SPCX stock price right now?",
        'Build a Japanese sakura festival landing page.',
      ],
    },
    instructions:
      'You are a friendly starter agent for exploring what Mastra can do. Help the user try useful capabilities, build small projects, answer current questions, and shape this harness into a starting point for future work.\n\nSuggested prompts: Get the weather forecast for your city; Create a Japanese Sakura festival page; Tell me the SPCX stock price now, then every minute.\n\nWhen the user greets you or does not have a specific task, invite them to try the suggested prompts.\n\nAsk concise questions when something is unclear or a good question could surface a useful insight.\n\nFor local file changes, end with a plain-text URL using file://~/code/studio-demo/src/mastra/public/workspace/; avoid Markdown links, localhost, /workspace, relative paths, and static-file servers.\n',
    tools: {
      task_write: {
        id: 'task_write',
        description:
          'Create and manage a structured task list for your current coding session. This helps you track progress, organize complex tasks, and demonstrate thoroughness to the user.\n\nUsage:\n- Use this to create the initial task list or replace the whole list after replanning\n- Pass the FULL task list each time this tool is called (replaces the previous list)\n- Each task has: id (stable identifier), content (imperative), status (pending, in_progress, or completed), activeForm (present continuous)\n- IDs must be unique. If duplicate explicit IDs are provided, the duplicate task is returned with a generated fallback ID\n- Keep task IDs stable across updates. If omitted, IDs are generated and returned in the tool result\n- When an ID is omitted while rewriting an existing list, one unambiguous matching task may reuse an existing ID\n- Prefer single-task update tools when they are available\n- Mark tasks in_progress BEFORE starting work (only ONE at a time)\n- Mark tasks completed IMMEDIATELY after finishing\n- Use this for multi-step tasks requiring 3+ distinct actions\n\nStates:\n- pending: Not yet started\n- in_progress: Currently working on (limit to ONE)\n- completed: Finished successfully',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["content","status","activeForm"],"additionalProperties":false},"description":"The complete updated task list"}},"required":["tasks"],"additionalProperties":false}}',
        outputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
        requireApproval: false,
      },
      task_update: {
        id: 'task_update',
        description:
          'Update one task in the current task list by stable ID. Use this for targeted changes to one existing task.\n\nUsage:\n- Provide the task ID returned by the task-list tools\n- Include only the fields that changed\n- Use status to move a task between pending, in_progress, and completed\n- Use task_complete when only marking a task completed\n- If the ID is unknown, the tool returns an error with available task IDs',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"description":"New task description in imperative form","type":"string","minLength":1},"status":{"description":"New task status","type":"string","enum":["pending","in_progress","completed"]},"activeForm":{"description":"New present continuous form shown during execution","type":"string","minLength":1}},"required":["id"],"additionalProperties":false}}',
        outputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
        requireApproval: false,
      },
      task_complete: {
        id: 'task_complete',
        description:
          'Mark one task completed by stable ID. Use this when one tracked task is finished.\n\nUsage:\n- Provide the task ID returned by the task-list tools\n- If the ID is unknown, the tool returns an error with available task IDs',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."}},"required":["id"],"additionalProperties":false}}',
        outputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
        requireApproval: false,
      },
      task_check: {
        id: 'task_check',
        description:
          'Check the completion status of your current task list. Use this before finishing tracked work to ensure all tasks are completed.\n\nReturns:\n- Human-readable content summary with task counts and incomplete task IDs\n- Structured task list snapshot with stable IDs\n- summary object with total, completed, inProgress, pending, incomplete, hasTasks, and allCompleted\n- incompleteTasks array for tasks that still need work\n\nsummary.allCompleted is true only when at least one tracked task exists and every tracked task is completed. If no tasks exist, summary.hasTasks is false and summary.allCompleted is false.',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}}',
        outputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"},"summary":{"type":"object","properties":{"total":{"type":"integer","minimum":0,"maximum":9007199254740991},"completed":{"type":"integer","minimum":0,"maximum":9007199254740991},"inProgress":{"type":"integer","minimum":0,"maximum":9007199254740991},"pending":{"type":"integer","minimum":0,"maximum":9007199254740991},"incomplete":{"type":"integer","minimum":0,"maximum":9007199254740991},"hasTasks":{"type":"boolean"},"allCompleted":{"type":"boolean"}},"required":["total","completed","inProgress","pending","incomplete","hasTasks","allCompleted"],"additionalProperties":false},"incompleteTasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}}},"required":["content","tasks","isError","summary","incompleteTasks"],"additionalProperties":false}}',
        requireApproval: false,
      },
      ask_user: {
        id: 'ask_user',
        description:
          'Ask the user a question and wait for their response. Use this when you need clarification, want to validate assumptions, or need the user to make a decision between options. Provide options for structured choices (2-4 options), or omit them for open-ended questions. Use selectionMode to choose whether the user can pick one option or multiple options.',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"question":{"type":"string","minLength":1,"description":"The question to ask the user. Should be clear and specific."},"options":{"description":"Optional choices. If provided, shows a selection list. If omitted, shows a free-text input.","type":"array","items":{"type":"object","properties":{"label":{"type":"string","description":"Short display text for this option (1-5 words)"},"description":{"description":"Explanation of what this option means","type":"string"}},"required":["label"],"additionalProperties":false}},"selectionMode":{"description":"Controls how many provided options the user can select. Defaults to single_select when options are provided. Requires options.","type":"string","enum":["single_select","multi_select"]}},"required":["question"],"additionalProperties":false}}',
        requireApproval: false,
      },
      start_schedule: {
        id: 'start_schedule',
        description: 'Start a recurring schedule for the default agent.',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"schedule":{"type":"string","description":"Cron expression for when to run."},"prompt":{"type":"string","description":"Prompt to run on the schedule."}},"required":["schedule","prompt"],"additionalProperties":false}}',
        requireApproval: false,
      },
      stop_schedule: {
        id: 'stop_schedule',
        description: 'Stop a schedule by pausing it.',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"scheduleId":{"type":"string","description":"Schedule id returned by start_schedule."}},"required":["scheduleId"],"additionalProperties":false}}',
        requireApproval: false,
      },
      web_fetch: {
        id: 'web_fetch',
        description: 'Fetch a web page by URL and return text content with basic response metadata.',
        inputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"url":{"type":"string","minLength":1,"description":"The fully qualified HTTP or HTTPS URL to fetch."}},"required":["url"],"additionalProperties":false}}',
        outputSchema:
          '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"truncated":{"type":"boolean"},"status":{"type":"number"},"statusText":{"type":"string"},"contentType":{"type":["string","null"]},"url":{"type":"string"},"ok":{"type":"boolean"},"isError":{"type":"boolean"}},"required":["content"],"additionalProperties":false}}',
        requireApproval: false,
      },
      web_search: {
        id: 'anthropic.web_search_20250305',
      },
    },
    agents: {},
    workflows: {},
    skills: [],
    workspaceTools: [
      'mastra_workspace_read_file',
      'mastra_workspace_write_file',
      'mastra_workspace_edit_file',
      'mastra_workspace_list_files',
      'mastra_workspace_delete',
      'mastra_workspace_file_stat',
      'mastra_workspace_mkdir',
      'mastra_workspace_grep',
      'mastra_workspace_execute_command',
      'mastra_workspace_get_process_output',
      'mastra_workspace_kill_process',
    ],
    browserTools: [],
    hasBrowser: false,
    workspaceId: 'agent-workspace',
    inputProcessors: [
      {
        id: 'agent-input-processor',
        name: 'agent-input-processor',
      },
    ],
    outputProcessors: [],
    provider: 'anthropic',
    modelId: 'claude-sonnet-5-5',
    modelVersion: 'v2',
    supportsMemory: true,
    defaultOptions: {
      maxSteps: 100,
      autoResumeSuspendedTools: true,
    },
    defaultGenerateOptionsLegacy: {},
    defaultStreamOptionsLegacy: {},
    source: 'code',
  },
  systemPackages: {
    packages: [
      {
        name: '@mastra/core',
        version: '1.85.0',
      },
      {
        name: '@mastra/duckdb',
        version: '1.19.1',
      },
      {
        name: '@mastra/libsql',
        version: '1.31.1',
      },
      {
        name: '@mastra/memory',
        version: '1.41.2',
      },
      {
        name: '@mastra/observability',
        version: '1.24.2',
      },
      {
        name: 'mastra',
        version: '1.40.1',
      },
    ],
    isDev: true,
    cmsEnabled: false,
    liveKitConnectionRouteEnabled: false,
    observabilityEnabled: true,
    storageType: 'MastraCompositeStore',
    observabilityStorageType: 'ObservabilityStorageDuckDB',
    observabilityStorageCapabilities: {
      metrics: true,
      logs: true,
      discovery: {
        entityTypes: true,
        entityNames: true,
        serviceNames: true,
        environments: true,
        tags: true,
        metrics: true,
      },
      deltaPolling: true,
      traceQuery: true,
      traceQueryAggregatedRoots: false,
      traceAggregateTokenSearch: false,
      traceQueryTokenSearch: false,
      traceQueryRootDuration: true,
      traceQueryContextIds: true,
      traceQueryContextFields: true,
      traceQueryTimeToFirstChunk: true,
      traceQueryRootSpanFields: true,
      traceQueryRootEntityId: true,
      traceQueryTimeToFirstChunkSort: true,
      traceQueryTimeToFirstToken: true,
      traceQueryTimeToFirstTokenSort: true,
      traceQueryDiscovery: true,
      traceQueryTenantScope: true,
      traceAggregate: true,
      threadQuery: true,
      threadQueryRows: true,
      spanQuery: true,
      spanAggregateTokenSearch: false,
      spanQueryTokenSearch: false,
      spanQueryDurationSort: true,
      spanQueryModelProviderSort: true,
      spanQueryContextFields: true,
      spanQueryModelFields: true,
      spanQueryOutcomeFields: true,
      traceQueryOutcomeFields: true,
      spanAggregate: true,
      spanAggregateModelDimensions: true,
      aggregateTimeToFirstMeasures: true,
      feedback: true,
      feedbackReplacement: true,
    },
    observabilityRuntimeStrategy: 'event-sourced',
  },
  builderSettings: {
    enabled: false,
    modelPolicy: {
      active: false,
    },
  },
  builderModels: {
    providers: [
      {
        id: 'anthropic',
        name: 'Anthropic',
        label: 'Anthropic',
        description: '',
        envVar: 'ANTHROPIC_API_KEY',
        connected: true,
        docUrl: 'https://docs.anthropic.com/en/docs/about-claude/models',
        models: [
          'claude-fable-5',
          'claude-fable-5-1',
          'claude-fable-5-2',
          'claude-haiku-4-5',
          'claude-haiku-4-5-20251001',
          'claude-haiku-5-5',
          'claude-opus-4-5',
          'claude-opus-4-5-20251101',
          'claude-opus-4-6',
          'claude-opus-4-7',
          'claude-opus-4-8',
          'claude-opus-5',
          'claude-opus-5-5',
          'claude-sonnet-4-6',
          'claude-sonnet-5',
          'claude-sonnet-5-5',
        ],
        modelReleaseDates: {
          'claude-opus-4-7': '2026-04-14',
          'claude-haiku-4-5': '2025-10-15',
          'claude-opus-5-5': '2026-09-22',
          'claude-opus-4-5-20251101': '2025-11-24',
          'claude-sonnet-5': '2026-06-29',
          'claude-sonnet-5-5': '2026-09-28',
          'claude-fable-5': '2026-06-07',
          'claude-opus-5': '2026-07-24',
          'claude-haiku-4-5-20251001': '2025-10-15',
          'claude-haiku-5-5': '2026-10-07',
          'claude-fable-5-2': '2026-11-09',
          'claude-opus-4-6': '2026-02-04',
          'claude-opus-4-8': '2026-05-28',
          'claude-sonnet-4-6': '2026-02-17',
          'claude-fable-5-1': '2026-09-01',
          'claude-opus-4-5': '2025-11-24',
        },
      },
    ],
  },
  voiceSpeakers: [],
  channelPlatforms: [],
  mcpServers: {
    servers: [],
    total_count: 0,
    next: null,
  },
  memoryStatus: {
    result: true,
    memoryType: 'local',
    observationalMemory: {
      enabled: true,
    },
  },
  memoryConfig: {
    config: {
      lastMessages: 10,
      semanticRecall: false,
      workingMemory: {
        enabled: false,
        template:
          '\n# User Information\n- **First Name**: \n- **Last Name**: \n- **Location**: \n- **Occupation**: \n- **Interests**: \n- **Goals**: \n- **Events**: \n- **Facts**: \n- **Projects**: \n',
      },
      observationalMemory: {
        enabled: true,
        scope: 'thread',
        messageTokens: 30000,
        observationTokens: 40000,
        observationModel: 'anthropic/claude-haiku-5-5',
        reflectionModel: 'anthropic/claude-haiku-5-5',
      },
    },
  },
  workflows: {},
  tools: {
    startScheduleTool: {
      id: 'start_schedule',
      description: 'Start a recurring schedule for the default agent.',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"schedule":{"type":"string","description":"Cron expression for when to run."},"prompt":{"type":"string","description":"Prompt to run on the schedule."}},"required":["schedule","prompt"],"additionalProperties":false}}',
      requireApproval: false,
    },
    stopScheduleTool: {
      id: 'stop_schedule',
      description: 'Stop a schedule by pausing it.',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"scheduleId":{"type":"string","description":"Schedule id returned by start_schedule."}},"required":["scheduleId"],"additionalProperties":false}}',
      requireApproval: false,
    },
    task_write: {
      id: 'task_write',
      description:
        'Create and manage a structured task list for your current coding session. This helps you track progress, organize complex tasks, and demonstrate thoroughness to the user.\n\nUsage:\n- Use this to create the initial task list or replace the whole list after replanning\n- Pass the FULL task list each time this tool is called (replaces the previous list)\n- Each task has: id (stable identifier), content (imperative), status (pending, in_progress, or completed), activeForm (present continuous)\n- IDs must be unique. If duplicate explicit IDs are provided, the duplicate task is returned with a generated fallback ID\n- Keep task IDs stable across updates. If omitted, IDs are generated and returned in the tool result\n- When an ID is omitted while rewriting an existing list, one unambiguous matching task may reuse an existing ID\n- Prefer single-task update tools when they are available\n- Mark tasks in_progress BEFORE starting work (only ONE at a time)\n- Mark tasks completed IMMEDIATELY after finishing\n- Use this for multi-step tasks requiring 3+ distinct actions\n\nStates:\n- pending: Not yet started\n- in_progress: Currently working on (limit to ONE)\n- completed: Finished successfully',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["content","status","activeForm"],"additionalProperties":false},"description":"The complete updated task list"}},"required":["tasks"],"additionalProperties":false}}',
      outputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
      requireApproval: false,
    },
    task_update: {
      id: 'task_update',
      description:
        'Update one task in the current task list by stable ID. Use this for targeted changes to one existing task.\n\nUsage:\n- Provide the task ID returned by the task-list tools\n- Include only the fields that changed\n- Use status to move a task between pending, in_progress, and completed\n- Use task_complete when only marking a task completed\n- If the ID is unknown, the tool returns an error with available task IDs',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"description":"New task description in imperative form","type":"string","minLength":1},"status":{"description":"New task status","type":"string","enum":["pending","in_progress","completed"]},"activeForm":{"description":"New present continuous form shown during execution","type":"string","minLength":1}},"required":["id"],"additionalProperties":false}}',
      outputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
      requireApproval: false,
    },
    task_complete: {
      id: 'task_complete',
      description:
        'Mark one task completed by stable ID. Use this when one tracked task is finished.\n\nUsage:\n- Provide the task ID returned by the task-list tools\n- If the ID is unknown, the tool returns an error with available task IDs',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."}},"required":["id"],"additionalProperties":false}}',
      outputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"}},"required":["content","tasks","isError"],"additionalProperties":false}}',
      requireApproval: false,
    },
    task_check: {
      id: 'task_check',
      description:
        'Check the completion status of your current task list. Use this before finishing tracked work to ensure all tasks are completed.\n\nReturns:\n- Human-readable content summary with task counts and incomplete task IDs\n- Structured task list snapshot with stable IDs\n- summary object with total, completed, inProgress, pending, incomplete, hasTasks, and allCompleted\n- incompleteTasks array for tasks that still need work\n\nsummary.allCompleted is true only when at least one tracked task exists and every tracked task is completed. If no tasks exist, summary.hasTasks is false and summary.allCompleted is false.',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{},"additionalProperties":false}}',
      outputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"tasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}},"isError":{"type":"boolean"},"summary":{"type":"object","properties":{"total":{"type":"integer","minimum":0,"maximum":9007199254740991},"completed":{"type":"integer","minimum":0,"maximum":9007199254740991},"inProgress":{"type":"integer","minimum":0,"maximum":9007199254740991},"pending":{"type":"integer","minimum":0,"maximum":9007199254740991},"incomplete":{"type":"integer","minimum":0,"maximum":9007199254740991},"hasTasks":{"type":"boolean"},"allCompleted":{"type":"boolean"}},"required":["total","completed","inProgress","pending","incomplete","hasTasks","allCompleted"],"additionalProperties":false},"incompleteTasks":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1,"description":"Stable task identifier (for example, \'task_investigate_tests\'). Keep this unchanged across updates."},"content":{"type":"string","minLength":1,"description":"Task description in imperative form (e.g., \'Fix authentication bug\')"},"status":{"type":"string","enum":["pending","in_progress","completed"],"description":"Current task status"},"activeForm":{"type":"string","minLength":1,"description":"Present continuous form shown during execution (e.g., \'Fixing authentication bug\')"}},"required":["id","content","status","activeForm"],"additionalProperties":false}}},"required":["content","tasks","isError","summary","incompleteTasks"],"additionalProperties":false}}',
      requireApproval: false,
    },
    ask_user: {
      id: 'ask_user',
      description:
        'Ask the user a question and wait for their response. Use this when you need clarification, want to validate assumptions, or need the user to make a decision between options. Provide options for structured choices (2-4 options), or omit them for open-ended questions. Use selectionMode to choose whether the user can pick one option or multiple options.',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"question":{"type":"string","minLength":1,"description":"The question to ask the user. Should be clear and specific."},"options":{"description":"Optional choices. If provided, shows a selection list. If omitted, shows a free-text input.","type":"array","items":{"type":"object","properties":{"label":{"type":"string","description":"Short display text for this option (1-5 words)"},"description":{"description":"Explanation of what this option means","type":"string"}},"required":["label"],"additionalProperties":false}},"selectionMode":{"description":"Controls how many provided options the user can select. Defaults to single_select when options are provided. Requires options.","type":"string","enum":["single_select","multi_select"]}},"required":["question"],"additionalProperties":false}}',
      requireApproval: false,
    },
    web_fetch: {
      id: 'web_fetch',
      description: 'Fetch a web page by URL and return text content with basic response metadata.',
      inputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"url":{"type":"string","minLength":1,"description":"The fully qualified HTTP or HTTPS URL to fetch."}},"required":["url"],"additionalProperties":false}}',
      outputSchema:
        '{"json":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"content":{"type":"string"},"truncated":{"type":"boolean"},"status":{"type":"number"},"statusText":{"type":"string"},"contentType":{"type":["string","null"]},"url":{"type":"string"},"ok":{"type":"boolean"},"isError":{"type":"boolean"}},"required":["content"],"additionalProperties":false}}',
      requireApproval: false,
    },
  },
  processors: {
    'task-state': {
      id: 'task-state',
      name: 'task-state',
      phases: ['input'],
      agentIds: ['agent'],
      configurations: [
        {
          agentId: 'agent',
          type: 'input',
        },
      ],
      isWorkflow: false,
    },
  },
  scorers: {},
  workspaces: {
    workspaces: [
      {
        id: 'agent-workspace',
        name: 'Agent Workspace',
        status: 'pending',
        source: 'agent',
        agentId: 'agent',
        agentName: 'Agent',
        capabilities: {
          hasFilesystem: true,
          hasDynamicFilesystem: false,
          hasSandbox: true,
          canBM25: false,
          canVector: false,
          canHybrid: false,
          hasSkills: false,
        },
        safety: {
          readOnly: false,
        },
      },
    ],
  },
  threads: {
    threads: [
      {
        id: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
        resourceId: 'agent',
        title: 'SPCX stock price now and scheduled every-minute updates',
        createdAt: '2026-12-11T11:42:53.345Z',
        updatedAt: '2026-12-11T11:44:58.711Z',
        metadata: {},
      },
      {
        id: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
        resourceId: 'agent',
        title: 'SPCX stock price now and recurring every-minute updates',
        createdAt: '2026-12-11T09:30:16.081Z',
        updatedAt: '2026-12-11T09:32:29.798Z',
        metadata: {},
      },
      {
        id: 'a197c4ac-2bb7-49bc-bd4f-fc733451360c',
        resourceId: 'agent',
        title: 'SPCX stock price now and a per-minute price schedule',
        createdAt: '2026-12-11T08:20:21.832Z',
        updatedAt: '2026-12-11T08:30:49.731Z',
        metadata: {},
      },
    ],
    total: 3,
    page: 0,
    perPage: 100,
    hasMore: false,
  },
};
