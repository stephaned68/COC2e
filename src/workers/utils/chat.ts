// src/workers/utils/chat.ts

import type { GenericCallback } from ".";

export function sendChatCmd(chatCmd: string): void {
  startRoll(chatCmd, roll => {
    if (chatCmd.startsWith("!"))
      console.log(chatCmd, roll);
    finishRoll(roll.rollId);
  });
}

export async function sendChatCmdAsync(chatCmd: string): Promise<void> {
  const roll = await startRoll(chatCmd);
  if (chatCmd.startsWith("!"))
    console.log(chatCmd, roll);
  finishRoll(roll.rollId);
}

export interface askCommandResult {
  ask: string;
  choices: string[];
}

export function askCommand(askParams: string | string[]): askCommandResult {
  if (!Array.isArray(askParams)) {
    askParams = [ askParams, "Non", "Oui" ];
  }
  const [ prompt, ...choices ] = askParams;
  const choice = choices.map((ch, ix) => `${ch},${ix + 1}`).join("|");
  return { 
    ask: `! {{ask=[[?{${prompt}|${choice}}]]}}`,
    choices
  };
}

export function ask(askParams: string | string[], callback: GenericCallback) {
  const { ask, choices } = askCommand(askParams);
  startRoll(ask, question => {
    const query = question.results.ask.result;
    if(query && callback)
      callback(query, choices);
    finishRoll(question.rollId);
  });
}

export interface askResult {
  selected: number;
  choices: string[];
}

export async function askAsync(askParams: string | string[]): Promise<askResult> {
  const { ask, choices } = askCommand(askParams);
  const question = await startRoll(ask);
  const selected = question.results.ask.result;
  finishRoll(question.rollId);
  return ({ selected, choices });
}