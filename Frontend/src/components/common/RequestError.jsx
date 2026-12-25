import { getApiErrorMessage } from "../../services/api.js";

export default function RequestError({ error, onRetry }) {
  return (
    <div className="request-error" role="alert">
      <p>{getApiErrorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
