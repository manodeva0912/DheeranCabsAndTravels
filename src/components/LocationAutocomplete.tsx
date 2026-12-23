"use client";

import { useEffect, useRef, useState, type FocusEventHandler, type KeyboardEvent, type Ref } from "react";
import { LoaderCircle, MapPin } from "lucide-react";
import { MapsApiError, searchPlaces, type PlaceSelection } from "@/lib/maps";

export type LocationAutocompleteProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (place: PlaceSelection) => void;
  onClearSelection: () => void;
  error?: string;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  inputRef?: Ref<HTMLInputElement>;
  required?: boolean;
  placeholder?: string;
};

type SearchState = {
  query: string;
  places: PlaceSelection[];
  loading: boolean;
  error: string;
  completed: boolean;
};

const initialSearch: SearchState = { query: "", places: [], loading: false, error: "", completed: false };

export function LocationAutocomplete({
  id, label, value, onChange, onSelect, onClearSelection, error, onBlur,
  inputRef, required = false, placeholder = "Search a place in India",
}: LocationAutocompleteProps) {
  const [search, setSearch] = useState<SearchState>(initialSearch);
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const query = value.trim().replace(/\s+/g, " ");
  const queryMatches = search.query === query;
  const places = queryMatches ? search.places : [];
  const eligible = query.length >= 3 && query.length <= 160 && value !== selectedLabel;
  const loading = eligible && (!queryMatches || search.loading);
  const expanded = focused && open && eligible;
  const listId = `${id}-suggestions`;
  const statusId = `${id}-location-status`;
  const errorId = `${id}-error`;
  const activePlace = activeIndex >= 0 ? places[activeIndex] : undefined;

  useEffect(() => {
    if (!focused || query.length < 3 || query.length > 160 || value === selectedLabel) return;
    const version = ++requestVersion.current;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearch({ query, places: [], loading: true, error: "", completed: false });
      setActiveIndex(-1);
      void searchPlaces(query, controller.signal).then((suggestions) => {
        if (controller.signal.aborted || version !== requestVersion.current) return;
        setSearch({ query, places: suggestions, loading: false, error: "", completed: true });
      }).catch((failure: unknown) => {
        if (controller.signal.aborted || version !== requestVersion.current) return;
        setSearch({
          query, places: [], loading: false, completed: true,
          error: failure instanceof MapsApiError ? failure.message : "Location suggestions are unavailable. You can enter your location manually.",
        });
      });
    }, 600);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [focused, query, value, selectedLabel]);

  useEffect(() => {
    if (expanded && activeIndex >= 0) {
      document.getElementById(`${id}-option-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [id, activeIndex, expanded]);

  function selectPlace(place: PlaceSelection) {
    requestVersion.current += 1;
    setSelectedLabel(place.label);
    onChange(place.label);
    onSelect(place);
    setOpen(false);
    setActiveIndex(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && eligible) {
      event.preventDefault();
      setOpen(true);
      if (places.length) {
        setActiveIndex((current) => event.key === "ArrowDown"
          ? (current + 1) % places.length
          : current <= 0 ? places.length - 1 : current - 1);
      }
      return;
    }
    if (event.key === "Enter" && expanded && places.length) {
      event.preventDefault();
      if (activePlace) selectPlace(activePlace);
    }
  }

  let status = "";
  if (expanded) {
    if (loading) status = "Searching locations…";
    else if (queryMatches && search.error) status = search.error;
    else if (queryMatches && search.completed && !places.length) status = "No matching places found. Try a nearby landmark or enter the location manually.";
    else if (places.length) status = `${places.length} suggestions. Use the up and down arrows, then Enter to select.`;
  }

  return (
    <div className="form-field location-field" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        setFocused(false);
        setOpen(false);
      }
    }}>
      <label className="field-label" htmlFor={id}>{label}{required ? <> <span aria-hidden="true">*</span></> : null}</label>
      <div className="location-input-wrap">
        <input
          ref={inputRef}
          id={id}
          className="form-input location-input"
          value={value}
          placeholder={placeholder}
          onChange={(event) => {
            setSelectedLabel(null);
            onChange(event.target.value);
            onClearSelection();
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => { setFocused(true); setOpen(true); }}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && activePlace ? `${id}-option-${activeIndex}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={[error ? errorId : "", statusId].filter(Boolean).join(" ")}
          autoComplete="off"
          spellCheck={false}
          maxLength={160}
          required={required}
        />
        {expanded && loading ? <LoaderCircle className="location-spinner" size={17} aria-hidden="true" /> : null}
        {expanded ? (
          <div className="location-panel">
            <div id={listId} role="listbox" aria-label={`${label} suggestions`} aria-busy={loading}>
              {places.map((place, index) => (
                <button
                  key={place.id}
                  id={`${id}-option-${index}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={activeIndex === index}
                  className={`location-option${activeIndex === index ? " is-active" : ""}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectPlace(place)}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <MapPin size={16} aria-hidden="true" />
                  <span>{place.label}</span>
                </button>
              ))}
            </div>
            {!places.length ? <p className={`location-message${queryMatches && search.error ? " location-message-error" : ""}`}>{status}</p> : null}
            <p className="location-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>
          </div>
        ) : null}
      </div>
      <span id={statusId} className="sr-only" role="status" aria-live="polite">{status}</span>
      {error ? <span className="field-error" id={errorId}>{error}</span> : null}
    </div>
  );
}
