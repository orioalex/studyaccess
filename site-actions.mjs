// Read-only adapter for the reference runtime. Both local runners use the same data.
import { actions, callAction } from './core.mjs';
export function registerActions(registry) {
  for (const [tool, action] of Object.entries(actions)) {
    registry.register({
      name: tool.slice('website_'.length),
      description: action.description + '. Fictional sample data only.',
      effect: 'read',
      inputSchema: action.parameters,
      execute: args => callAction(tool, args),
    });
  }
}
