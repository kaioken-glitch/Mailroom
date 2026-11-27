import type { ReplyTemplate } from "./replies";

export const defaultTemplates: ReplyTemplate[] = [
  {
    id: "update",
    label: "Ask for an update",
    when: { awaiting: "company", minDays: 2 },
    body: "I'm following up on {{subject}}. It has been {{days|a few}} days since my last message and I haven't had an update yet. Could you let me know where things stand and when I can expect a resolution?\n\nThank you for your help.",
  },
  {
    id: "escalate",
    label: "Escalate this",
    when: { awaiting: "company", minDays: 5 },
    body: "I have been waiting a while for a resolution to {{subject}}. Could you please escalate this to a senior team member or supervisor? A clear next step and timeline would be much appreciated.\n\nThank you for your understanding.",
  },
  {
    id: "provide",
    label: "Send the details",
    when: { awaiting: "you" },
    body: "Thank you for getting back to me. Here is the information you asked for:\n\n{{details}}\n\nPlease let me know if you need anything else.",
  },
  {
    id: "resolved",
    label: "Confirm it's resolved",
    when: { awaiting: "you", status: ["open", "update"] },
    body: "Thank you, this has been resolved on my side. You're welcome to close {{subject}}.\n\nI appreciate your help.",
  },
  {
    id: "thanks",
    label: "Say thanks",
    when: { status: ["resolved"] },
    body: "Thank you for resolving {{subject}}. I appreciate your help.",
  },
  {
    id: "reopen",
    label: "Reopen this ticket",
    when: { status: ["resolved"] },
    body: "The issue with {{subject}} is still not resolved. Could you please take another look?\n\nWhat is still happening:\n{{details}}\n\nThank you.",
  },
  {
    id: "refund",
    label: "Request a refund",
    body: "I would like to request a refund for {{ref|my order}}. Please let me know what information you need from me and how long the refund will take to process.\n\nThank you.",
  },
];