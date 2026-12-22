"use client";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { loadTasks } from "@/store/features/allTasksSlice";
import { AppDispatch } from "@/store/store";
import AddTask from "./AddTask";
import TaskList from "./TaskList";

const HomeTasks = () => {
  const dispatch = useDispatch<AppDispatch>();
  useEffect(() => {
    dispatch(loadTasks({ filter: "active", page: 1, limit: 100 }));
  }, [dispatch]);

  return (
    <section className="space-y-4">
      <h2 className="text-4xl">الكلام على إيه؟</h2>
      <AddTask />
      <TaskList sortable />
    </section>
  );
};

export default HomeTasks;
