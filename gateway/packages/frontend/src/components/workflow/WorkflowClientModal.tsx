import { type Component } from 'solid-js';
import type { WorkflowDefinition } from 'manifest-shared';
import { installOrigin } from '../../services/install-endpoints.js';
import { clientSnippet, metadataHeaderName } from '../../services/workflow-snippet.js';
import CodeBlock from '../CodeBlock.jsx';
import { IconClose } from './icons.js';

interface Props {
  definition: WorkflowDefinition;
  onClose: () => void;
}

/** How an app sends back the metadata the workflow returns, with code to copy. */
const WorkflowClientModal: Component<Props> = (props) => (
  <div
    class="modal-overlay"
    onClick={(event) => {
      if (event.target === event.currentTarget) props.onClose();
    }}
    onKeyDown={(event) => {
      if (event.key === 'Escape') props.onClose();
    }}
  >
    <div
      class="modal-card wf-client"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wf-client-title"
    >
      <div class="wf-client__header">
        <h2 class="modal-card__title" id="wf-client-title">
          Connect your app
        </h2>
        <button type="button" class="wf-icon-button" onClick={props.onClose} aria-label="Close">
          <IconClose size={16} />
        </button>
      </div>
      <p class="modal-card__desc">
        A model step can mark its responses. Send that mark back with the next request of the same
        conversation and an If step can read it, so the conversation keeps going to the same model.
      </p>
      <CodeBlock
        code={clientSnippet(`${installOrigin()}/v1`, props.definition)}
        language="typescript"
      />
      <p class="wf-client__note">
        The mark also travels as the <code>{metadataHeaderName(props.definition)}</code> header, on
        the response and on the request. Use the header when you stream: a streamed response has no
        body field to read.
      </p>
      <div class="wf-client__footer">
        <button type="button" class="btn btn--primary" onClick={props.onClose}>
          Done
        </button>
      </div>
    </div>
  </div>
);

export default WorkflowClientModal;
