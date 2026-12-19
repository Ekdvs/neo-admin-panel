
import axios from "axios";
import { toast } from "react-hot-toast";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL?.trim() || "",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 15000,
});

api.interceptors.request.use(
  (config) => {
    if (
      typeof FormData !== "undefined" &&
      config.data instanceof FormData
    ) {
      delete config.headers["Content-Type"];
    }

    console.log("API REQUEST:", config.baseURL, config.url);

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error("API ERROR:", {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      url: error.config?.url,
      baseURL: error.config?.baseURL,
    });

    const status = error.response?.status;
    const message = error.response?.data?.message;

    if (status === 401) {
      if (typeof window !== "undefined") {
        toast.error("Session expired. Please login again.");

        if (window.location.pathname !== "/") {
          window.location.href = "/";
        }
      }
    } else {
      toast.error(message || "Something went wrong!");
    }

    return Promise.reject(error);
  }
);

export default api;
