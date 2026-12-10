import type { ReplyTemplate } from "./replies";

export const defaultTemplates: ReplyTemplate[] = [
  {
    id: "update",
    label: "Ask for an update",
    when: { category: "support", awaiting: "company", minDays: 2 },
    body: "I'm following up on {{subject}}. It has been {{days|a few}} days since my last message and I haven't had an update yet. Could you let me know where things stand and when I can expect a resolution?\n\nThank you for your help.",
  },
  {
    id: "escalate",
    label: "Escalate this",
    when: { category: "support", awaiting: "company", minDays: 5 },
    body: "I have been waiting a while for a resolution to {{subject}}. Could you please escalate this to a senior team member or supervisor? A clear next step and timeline would be much appreciated.\n\nThank you for your understanding.",
  },
  {
    id: "provide",
    label: "Send the details",
    when: { category: "support", awaiting: "you" },
    body: "Thank you for getting back to me. Here is the information you asked for:\n\n{{details}}\n\nPlease let me know if you need anything else.",
  },
  {
    id: "resolved",
    label: "Confirm it's resolved",
    when: { category: "support", awaiting: "you", status: ["open", "update"] },
    body: "Thank you, this has been resolved on my side. You're welcome to close {{subject}}.\n\nI appreciate your help.",
  },
  {
    id: "thanks",
    label: "Say thanks",
    when: { category: "support", status: ["resolved"] },
    body: "Thank you for resolving {{subject}}. I appreciate your help.",
  },
  {
    id: "reopen",
    label: "Reopen this ticket",
    when: { category: "support", status: ["resolved"] },
    body: "The issue with {{subject}} is still not resolved. Could you please take another look?\n\nWhat is still happening:\n{{details}}\n\nThank you.",
  },
  {
    id: "track",
    label: "Ask where my order is",
    when: { category: "updates" },
    body: "Could you tell me where {{ref|my order}} is right now? The last update I received was \"{{subject}}\" and I haven't seen a newer one.\n\nThank you.",
  },
  {
    id: "delivery",
    label: "Ask for a delivery date",
    when: { category: "updates" },
    body: "Could you confirm the expected delivery date for {{ref|my order}}? If something is holding it up, please let me know what it is.\n\nThank you.",
  },
  {
    id: "ack",
    label: "Thanks, got it",
    when: { category: "updates" },
    body: "Thank you for the update. I've got it.",
  },
  {
    id: "refund",
    label: "Request a refund",
    body: "I would like to request a refund for {{ref|my order}}. Please let me know what information you need from me and how long the refund will take to process.\n\nThank you.",
  },
];