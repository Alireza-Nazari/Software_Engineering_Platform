import { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogActions from "@mui/material/DialogActions";
import { createTheme, ThemeProvider } from "@mui/material/styles";

const theme = createTheme({ shape: { borderRadius: 12 } });

export function MuiDemo() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("No change");
  return (
    <ThemeProvider theme={theme}>
      <section aria-label="MUI example">
        <h2>Material UI</h2>
        <Button variant="outlined" onClick={() => setOpen(true)}>
          Change plan
        </Button>
        <Dialog open={open} onClose={() => setOpen(false)}
          aria-labelledby="mui-plan-title" aria-describedby="mui-plan-description">
          <DialogTitle id="mui-plan-title">Use the team plan?</DialogTitle>
          <DialogContent>
            <DialogContentText id="mui-plan-description">
              This practice example changes only the message on this page.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button autoFocus onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              setResult("Team plan selected");
              setOpen(false);
            }}>Confirm</Button>
          </DialogActions>
        </Dialog>
        <p role="status">{result}</p>
      </section>
    </ThemeProvider>
  );
}
