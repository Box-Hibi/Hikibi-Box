import React from "react";
import ReactDOM from "react-dom/client";
import QPanel from "./Modules/UI/QPanel";
import "./styles.css";
import {AuthProvider} from './auth/AuthProvider';

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><AuthProvider><QPanel /></AuthProvider></React.StrictMode>,
);
