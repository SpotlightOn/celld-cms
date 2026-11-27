import { Datagrid, List, TextField } from "react-admin";

export const ContentTypeList = () => (
  <List exporter={false}>
    <Datagrid bulkActionButtons={false}>
      <TextField source="id" label="Slug" />
      <TextField source="name" />
      <TextField source="slug" />
    </Datagrid>
  </List>
);
